from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import patch

from rest_framework.exceptions import ValidationError

from backend.utils import usage_data_preparation as preparation


class ProjectStorageIngestionTests(TestCase):
    def save_records(self, rows, leaders, verify):
        project = SimpleNamespace(pk=47, identifier="internal-project")
        member = SimpleNamespace(pk=2)
        with patch.object(preparation.models, "Project", create=True) as projects, \
                patch.object(preparation.models, "UserProject", create=True) as memberships, \
                patch.object(preparation.models, "ResourceUsage", create=True) as records, \
                patch.object(preparation.Usage, "_users", return_value=({"member": member}, set())), \
                patch.object(preparation.Usage, "_projects", return_value=({"public-project": project}, set())), \
                patch.object(preparation.settings, "PROJECT_IDENTIFIER_MAP", [], create=True):
            projects.objects.all.return_value = [project]
            projects.objects.get.return_value = project
            memberships.objects.filter.return_value.select_related.return_value.order_by.return_value = [
                SimpleNamespace(user=leader) for leader in leaders
            ]
            records.side_effect = lambda **values: SimpleNamespace(**values)
            usage = preparation.Usage(rows, "supek", chunk_size=2)
            usage.projects_mapping = {"public-project": "internal-project"}
            verify(usage, records, memberships, project, member)

    def snapshot(self, **values):
        return {
            "project": "public-project", "end_time": 1791237599,
            "storage_project_mb": 144, "storage_project_nfiles": 253,
            **values,
        }

    def test_missing_null_and_blank_users_resolve_to_leader_across_chunks(self):
        leader = SimpleNamespace(pk=9)

        def verify(usage, records, memberships, project, member):
            usage.save()
            saved = [row for call in records.objects.bulk_create.call_args_list for row in call.args[0]]
            self.assertEqual(len(saved), 3)
            for row in saved:
                self.assertIs(row.user, leader)
                self.assertIs(row.project, project)
                self.assertEqual(row.accounting_record, {
                    "storage_project_mb": 144, "storage_project_nfiles": 253,
                })
            memberships.objects.filter.assert_called_once_with(project=project, role__name="lead")

        self.save_records([self.snapshot(), self.snapshot(user=None), self.snapshot(user="")], [leader], verify)

    def test_mixed_compute_and_project_storage_preserve_explicit_user(self):
        leader = SimpleNamespace(pk=9)
        compute = {"project": "public-project", "user": "member", "end_time": 1791237599,
                   "walltime": "3600", "ncpus": "8", "ngpus": "2"}

        def verify(usage, records, memberships, project, member):
            usage.save()
            saved = records.objects.bulk_create.call_args.args[0]
            self.assertIs(saved[0].user, leader)
            self.assertNotIn("cpuh", saved[0].accounting_record)
            self.assertNotIn("gpuh", saved[0].accounting_record)
            self.assertIs(saved[1].user, member)
            self.assertEqual(saved[1].accounting_record["cpuh"], 8)
            self.assertEqual(saved[1].accounting_record["gpuh"], 2)

        self.save_records([self.snapshot(), compute], [leader], verify)

    def test_non_storage_userless_records_remain_userless(self):
        row = {"project": "public-project", "end_time": 1791237599,
               "walltime": "3600", "ncpus": "8", "ngpus": "2"}

        def verify(usage, records, memberships, project, member):
            usage.save()
            self.assertIsNone(records.objects.bulk_create.call_args.args[0][0].user)
            memberships.objects.filter.assert_not_called()

        self.save_records([row], [], verify)

    def test_no_or_multiple_leaders_return_clear_error(self):
        for leaders in ([], [SimpleNamespace(pk=8), SimpleNamespace(pk=9)]):
            with self.subTest(leaders=len(leaders)):
                def verify(usage, records, memberships, project, member):
                    with self.assertRaises(ValidationError) as raised:
                        usage.save()
                    self.assertIn("exactly one leader", str(raised.exception.detail))
                    records.objects.bulk_create.assert_not_called()

                self.save_records([self.snapshot()], leaders, verify)
