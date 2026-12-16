from django.conf import settings
from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings


class StorageGraphConfigurationTests(TestCase):
    def assert_storage_flag(self, active):
        for enabled in (False, True):
            with self.subTest(active=active, enabled=enabled), override_settings(
                SHOW_STORAGE_GRAPHS=enabled
            ):
                response = self.client.get('/api/v1/sessionactive/')
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json()['active'], active)
                self.assertIs(response.json()['config']['enable_storage_accounting'], enabled)

    def test_flag_is_exposed_before_login(self):
        self.assert_storage_flag(active=False)

    def test_flag_is_exposed_after_login(self):
        user = get_user_model().objects.create_user(
            username='storage-config-user', status=False, mailinglist_subscribe=False
        )
        self.client.force_login(user, backend='django.contrib.auth.backends.ModelBackend')
        self.assert_storage_flag(active=True)

    def test_missing_setting_disables_storage_graphs(self):
        with override_settings():
            del settings.SHOW_STORAGE_GRAPHS
            response = self.client.get('/api/v1/sessionactive/')
            self.assertEqual(response.status_code, 200)
            self.assertIs(response.json()['config']['enable_storage_accounting'], False)
