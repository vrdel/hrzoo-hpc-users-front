"""Query budgets and response semantics for nested response loading."""
import csv
from datetime import timedelta
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
from unittest.mock import patch

from django.core.management import call_command
from django.db import connection
from django.test import TestCase, override_settings, skipUnlessDBFeature
from django.test.utils import CaptureQueriesContext
from django.utils import timezone

from backend import models, serializers, serializers_internal
from backend.api.internal.view_invite import InvitesSent
from backend.api.internal.view_projects import Projects, ProjectsRole
from backend.api.internal.view_users import UsersInfo, UsersInfoInactive, UserInfo
from backend.api.internal.view_sshkeys import SshKeys
from backend.api.view_accounting import AccountingUserProjectAPI
from backend.api.view_projects import MerlinProjectsAPI
from backend.api.view_userproject import UserProjectAPI
from backend.api.view_sshkeys import SshKeysAPI
from backend.caching import store
from backend.dashboard.indicators import DashboardIndicators
from backend.response_queries import users_for_response
from backend.utils.accounting import get_active_users, get_active_AI_users
from backend.utils.institutions import InstitutionLookup


@override_settings(PROJECT_IDENTIFIER_MAP=[], MAP_REALMS=[], EMAIL_SEND=False)
class ResponseQueryTests(TestCase):
    def setUp(self):
        self.now = timezone.now()
        self.state = models.State.objects.create(name='approve')
        self.kind = models.ProjectType.objects.create(name='internal')
        self.lead = models.Role.objects.create(name='lead')
        self.collaborator = models.Role.objects.create(name='collaborator')
        self.owner = self.user('owner')
        self.owner.is_staff = True
        self.owner.save()
        self.request = SimpleNamespace(user=self.owner, query_params={})
        self.institution = models.CrorisInstitutions.objects.create(
            active=True, name_short='Test', name_long='Test institution',
            realm='test.hr', oib='123', mbu='321',
        )
        self.projects = []
        for i in range(5):
            project = models.Project.objects.create(
                identifier=f'p{i}', name=f'Project {i}', is_active=True,
                state=self.state, project_type=self.kind, institute='Test',
                date_approved=self.now, date_submitted=self.now + timedelta(seconds=i),
                date_start=self.now.date() - timedelta(days=2),
                date_end=self.now.date() + timedelta(days=20),
                science_field=[], staff_resources_type=[], uses_ai_tech=(i == 0),
            )
            self.projects.append(project)
            member = self.user(f'member{i}')
            models.UserProject.objects.create(user=member, project=project, role=self.collaborator)
            models.UserProject.objects.create(user=self.owner, project=project, role=self.lead)
            if i % 2 == 0:
                models.SSHPublicKey.objects.create(user=member, fingerprint=f'key{i}', public_key='test')
            models.StaffComment.objects.create(project=project, comment=f'comment {i}')
        self.get_patch = patch.object(store, 'get', return_value=None)
        self.set_patch = patch.object(store, 'set')
        self.get_patch.start()
        self.set_patch.start()
        self.addCleanup(self.get_patch.stop)
        self.addCleanup(self.set_patch.stop)

    def user(self, username):
        return models.User.objects.create(
            username=username, status=False, mailinglist_subscribe=False,
            person_institution='Test',
        )

    def measured(self, count, fn):
        with self.assertNumQueries(count):
            return fn()

    def test_active_users_counts_and_role_order_are_preserved(self):
        models.UserProject.objects.create(user=self.owner, project=self.projects[0], role=self.collaborator)
        for n in range(2):
            models.SSHPublicKey.objects.create(user=self.owner, fingerprint=f'owner{n}', public_key='test')
        data = self.measured(4, lambda: UsersInfo().get(self.request).data)
        owner = next(row for row in data if row['username'] == 'owner')
        self.assertEqual(owner['n_ssh_key'], 2)
        self.assertTrue(owner['ssh_key'])
        self.assertEqual([p['role'] for p in owner['projects']], ['lead'] * 5 + ['collaborator'])
        self.assertEqual([p['identifier'] for p in owner['projects']], ['p0', 'p1', 'p2', 'p3', 'p4', 'p0'])
        empty = self.user('no-projects')
        again = self.measured(4, lambda: UsersInfo().get(self.request).data)
        self.assertNotIn(empty.username, [row['username'] for row in again])
        self.assertEqual(data, again)

    def test_inactive_users_history_and_zero_keys(self):
        empty = self.user('no-projects')
        empty.person_username = 'unassigned'
        empty.save()
        self.owner.person_username = 'former-owner'
        self.owner.save()
        models.UserProjectHistory.objects.create(
            user=self.owner, project=None, project_identifier='deleted',
            role='lead', date_left=self.now,
        )
        models.UserProjectHistory.objects.create(
            user=self.owner, project=self.projects[0], project_identifier='p0',
            role='collaborator', date_left=self.now,
        )
        data = self.measured(3, lambda: UsersInfoInactive().get(self.request).data)
        self.assertEqual(data[0]['username'], empty.username)
        self.assertEqual(data[0]['person_username'], 'unassigned')
        self.assertEqual(data[0]['n_ssh_key'], 0)
        self.assertFalse(data[0]['ssh_key'])
        owner = next(row for row in data if row['username'] == 'owner')
        self.assertEqual(owner['person_username'], 'former-owner')
        self.assertIn({'identifier': 'deleted', 'state': '', 'role': 'lead', 'type': ''}, owner['projects'])
        self.assertIn({'identifier': 'p0', 'state': 'approve', 'role': 'collaborator', 'type': 'internal'}, owner['projects'])

    def test_inactive_users_cache_without_usernames_is_rebuilt(self):
        self.owner.person_username = 'former-owner'
        self.owner.save()
        with patch.object(store, 'get', return_value=[{'username': self.owner.username}]):
            data = self.measured(3, lambda: UsersInfoInactive().get(self.request).data)
        owner = next(row for row in data if row['username'] == self.owner.username)
        self.assertEqual(owner['person_username'], 'former-owner')
        store.set.assert_called_once()

    def test_all_personal_role_and_single_project_responses(self):
        models.UserProject.objects.create(user=self.owner, project=self.projects[0], role=self.collaborator)
        expected = serializers_internal.ProjectSerializerGet(
            [up.project for up in models.UserProject.objects.filter(user=self.owner).order_by('-project__date_submitted')],
            many=True,
        ).data
        result = self.measured(5, lambda: Projects().get(self.request).data)
        self.assertEqual(result, expected)
        self.assertEqual(len(result), 6)  # Preserve duplicate membership roles.
        role_expected = serializers_internal.ProjectSerializerGet(
            [up.project for up in models.UserProject.objects.filter(user=self.owner, role=self.lead).order_by('-project__date_submitted')],
            many=True,
        ).data
        self.assertEqual(self.measured(6, lambda: ProjectsRole().get(self.request, targetrole='lead').data), role_expected)
        all_expected = serializers_internal.ProjectSerializerGet(models.Project.objects.order_by('-date_submitted'), many=True).data
        self.assertEqual(self.measured(5, lambda: Projects().get(self.request, specific='all').data), all_expected)
        self.assertEqual(self.measured(5, lambda: Projects().get(self.request, specific='p0').data), all_expected[-1])

    def test_user_detail_and_session_data(self):
        expected = serializers_internal.UserSerializerFiltered(models.User.objects.get(pk=self.owner.pk)).data
        self.assertEqual(self.measured(2, lambda: UserInfo().get(self.request, username='owner').data), expected)
        expected = serializers.UsersSerializer(models.User.objects.get(pk=self.owner.pk)).data
        self.assertEqual(self.measured(2, lambda: serializers.UsersSerializer(users_for_response().get(pk=self.owner.pk)).data), expected)
        for user in users_for_response():
            with self.assertNumQueries(0):
                data = serializers_internal.UserSerializerFiltered(user).data
                for membership in data['userproject_set']:
                    self.assertEqual(membership['user']['sshkeys'], user.has_sshkeys)

    def test_external_memberships_database_branches(self):
        view = UserProjectAPI()
        view.request = self.request
        expected = serializers.UserProjectSerializer(models.UserProject.objects.all(), many=True).data
        self.assertEqual(self.measured(1, lambda: view.get(self.request).data), expected)
        self.request.query_params = {'projects': 'p0'}
        expected = serializers.UserProjectSerializer(models.UserProject.objects.filter(project=self.projects[0]), many=True).data
        self.assertEqual(self.measured(1, lambda: view.get(self.request).data), expected)

    @skipUnlessDBFeature('supports_json_field_contains')
    def test_external_membership_tag_filter(self):
        project = self.projects[0]
        project.staff_resources_type = [{'label': 'CPU', 'value': 'CPU'}]
        project.save()
        self.request.query_params = {'tags': 'CPU'}
        view = UserProjectAPI()
        view.request = self.request
        expected = serializers.UserProjectSerializer(
            models.UserProject.objects.filter(project=project), many=True
        ).data
        self.assertEqual(self.measured(1, lambda: view.get(self.request).data), expected)

    def test_ssh_list_response_equivalence(self):
        expected = serializers_internal.SshKeysSerializer(models.SSHPublicKey.objects.all(), many=True).data
        self.assertEqual(self.measured(2, lambda: SshKeys().get(self.request, username='all').data), expected)
        expected = serializers.SshKeysSerializer(models.SSHPublicKey.objects.all(), many=True).data
        self.assertEqual(self.measured(1, lambda: SshKeysAPI().get(self.request).data), expected)

    def test_accounting_institution_lookup_is_shared_and_fresh(self):
        view = AccountingUserProjectAPI()
        view.request = self.request
        data = self.measured(3, lambda: view.get(self.request).data)
        self.assertEqual(len(data), 5)
        for project in data:
            self.assertEqual(project['ustanova'], {'naziv': 'Test institution', 'oib': '123', 'mbu': '321'})
            self.assertEqual(project['realm'], 'test.hr')
            self.assertEqual(project['finance'], ['Test institution'])
            self.assertTrue(all(u['ustanova'] == 'Test institution' for u in project['users']))
        self.institution.name_long = 'Changed'
        self.institution.save()
        data = self.measured(3, lambda: view.get(self.request).data)
        self.assertEqual(data[0]['ustanova']['naziv'], 'Changed')

    def test_institution_missing_duplicate_and_finance_fallbacks(self):
        lookup = InstitutionLookup()
        with self.assertRaises(models.CrorisInstitutions.DoesNotExist):
            lookup.get('absent')
        models.CrorisInstitutions.objects.create(active=True, name_short='Test')
        with self.assertRaises(models.CrorisInstitutions.MultipleObjectsReturned):
            InstitutionLookup().get('Test')
        project = self.projects[0]
        project.institute = 'absent'
        with override_settings(MAP_REALMS=[{'from': 'absent', 'to': 'fallback.hr'}]):
            data = serializers.AccountingUserProjectSerializer(project, context={'institution_lookup': lookup}).data
        self.assertEqual(data['realm'], 'fallback.hr')
        self.assertEqual(data['finance'], ['absent'])
        self.assertEqual(data['ustanova'], {'naziv': 'absent', 'oib': '', 'mbu': ''})

    def test_merlin_and_sent_invites(self):
        for i, project in enumerate(self.projects):
            models.CustomInvitation.create(email=f'pending{i}@example.org', inviter=self.owner, project=project)
            invitation = models.CustomInvitation.create(email=f'accepted{i}@example.org', inviter=self.owner, project=project)
            invitation.accepted = True
            invitation.save()
        expected = serializers.MerlinProjectsSerializer(models.Project.objects.get(pk=self.projects[0].pk)).data
        self.assertEqual(self.measured(3, lambda: MerlinProjectsAPI().get(self.request, proj_id=self.projects[0].pk).data), expected)
        expected = serializers_internal.InvitesSerializer(models.CustomInvitation.objects.filter(inviter=self.owner), many=True).data
        self.assertEqual(self.measured(3, lambda: InvitesSent().get(self.request).data), expected)

    def test_reporting_users_and_dashboard(self):
        start, end = self.now - timedelta(days=2), self.now + timedelta(days=2)
        expected = set(models.User.objects.values_list('pk', flat=True))
        actual = self.measured(1, lambda: {u.pk for u in get_active_users(start, end)})
        self.assertEqual(actual, expected)
        expected_ai = set(self.projects[0].users.values_list('pk', flat=True))
        self.assertEqual(self.measured(1, lambda: {u.pk for u in get_active_AI_users(start, end)}), expected_ai)
        indicators = DashboardIndicators(self.now.month, self.now.year)
        self.assertEqual(self.measured(1, lambda: set(indicators._users('Test'))), set(models.User.objects.values_list('username', flat=True)))
        self.assertEqual(self.measured(1, lambda: indicators.projects('Test')), 5)
        self.assertEqual(self.measured(3, indicators.institutions), {'Test': {'oib': '123', 'mbu': '321'}})

    def test_usage_csv_batches_maps_and_joins_projects(self):
        for project in self.projects:
            models.ResourceUsage.objects.create(
                user=self.owner, project=project, resource_name='cloud',
                end_time=self.now,
                accounting_record={'cpuh': 1, 'gpuh': 0, 'walltime': 2, 'wait_time': 0, 'instance_id': 'vm'},
            )
        with TemporaryDirectory() as directory:
            target = str(Path(directory) / 'usage.csv')
            # Querysets and both institution maps are evaluated once for the export.
            with CaptureQueriesContext(connection) as queries:
                call_command('usage_csv', filename=target, year=self.now.year)
            self.assertEqual(len(queries), 3)
            with open(target) as stream:
                rows = list(csv.DictReader(stream, delimiter='*'))
            self.assertEqual(len(rows), 5)
            self.assertTrue(all(row['institution'] == 'Test institution' and row['realm'] == 'test.hr' for row in rows))

    def test_project_csv_prefetches_users_and_types(self):
        with TemporaryDirectory() as directory:
            target = str(Path(directory) / 'projects.csv')
            with self.assertNumQueries(4):
                call_command('usage_project_csv', filename=target, year=self.now.year)
            with open(target) as stream:
                rows = list(csv.DictReader(stream, delimiter='*'))
            self.assertEqual(len(rows), 5)
            self.assertTrue(all(row['number_of_users'] == '2' for row in rows))

    def test_query_budgets_hold_for_one_and_many_projects(self):
        for size in (5, 1):
            if size == 1:
                models.Project.objects.exclude(pk=self.projects[0].pk).delete()
            with self.subTest(projects=size):
                self.measured(4, lambda: UsersInfo().get(self.request).data)
                self.measured(3, lambda: UsersInfoInactive().get(self.request).data)
                self.measured(5, lambda: Projects().get(self.request).data)
                self.measured(2, lambda: UserInfo().get(self.request, username='owner').data)
                view = AccountingUserProjectAPI()
                view.request = self.request
                self.measured(3, lambda: view.get(self.request).data)
