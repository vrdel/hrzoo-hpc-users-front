from io import StringIO

from django.core.management import call_command
from django.test import TestCase, override_settings

from backend import models


@override_settings(MAP_INSTITUTIONS=[])
class FixUserInstitutionTests(TestCase):
    def setUp(self):
        self.institution = models.CrorisInstitutions.objects.create(
            oib='12345678901', name_short='Canonical institution',
            name_long='Canonical institution', active=True,
            contact_web='https://institute.example',
        )
        self.user = models.User.objects.create(
            username='institution-user', status=False, mailinglist_subscribe=False,
            person_institution='Custom institution',
            person_institution_oib=self.institution.oib,
            person_institution_manual_set=True,
        )

    def run_command(self, *args):
        call_command('fix_institution', '--user', *args, stdout=StringIO())
        self.user.refresh_from_db()

    def test_manual_institution_is_preserved_by_default(self):
        self.run_command('--yes')
        self.assertEqual(self.user.person_institution, 'Custom institution')
        self.assertTrue(self.user.person_institution_manual_set)

    def test_override_updates_from_oib_and_preserves_manual_flag(self):
        self.run_command('--ignore-manual-set', '--yes')
        self.assertEqual(self.user.person_institution, self.institution.name_short)
        self.assertTrue(self.user.person_institution_manual_set)

    def test_override_without_yes_does_not_save(self):
        self.run_command('--ignore-manual-set')
        self.assertEqual(self.user.person_institution, 'Custom institution')
        self.assertTrue(self.user.person_institution_manual_set)

    def test_non_manual_institution_still_updates_without_override(self):
        self.user.person_institution_manual_set = False
        self.user.save()
        self.run_command('--yes')
        self.assertEqual(self.user.person_institution, self.institution.name_short)
        self.assertFalse(self.user.person_institution_manual_set)

    def test_override_also_allows_email_domain_matching(self):
        self.user.person_institution_oib = ''
        self.user.person_mail = 'user@institute.example'
        self.user.person_uniqueid = 'user@institute.example'
        self.user.save()
        self.run_command('--ignore-manual-set', '--yes')
        self.assertEqual(self.user.person_institution, self.institution.name_short)
        self.assertTrue(self.user.person_institution_manual_set)

    @override_settings(MAP_INSTITUTIONS=[{'from': 'Custom institution', 'to': 'Mapped institution'}])
    def test_gmail_pass_respects_manual_flag_and_override(self):
        self.user.person_institution_oib = ''
        self.user.person_mail = 'user@gmail.com'
        self.user.save()
        self.run_command('--yes')
        self.assertEqual(self.user.person_institution, 'Custom institution')
        self.run_command('--ignore-manual-set')
        self.assertEqual(self.user.person_institution, 'Custom institution')
        self.run_command('--ignore-manual-set', '--yes')
        self.assertEqual(self.user.person_institution, 'Mapped institution')
        self.assertTrue(self.user.person_institution_manual_set)
