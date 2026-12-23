from datetime import date
from unittest.mock import patch

from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from backend import models


@override_settings(EMAIL_SEND=False)
class CroRISProjectDateTests(TestCase):
    endpoint = '/api/v1/internal/projects-research/'

    def setUp(self):
        user = models.User.objects.create(
            username='croris-lead', person_oib='12345678901',
            status=True, mailinglist_subscribe=False,
        )
        self.client = APIClient()
        self.client.force_authenticate(user=user)
        models.State.objects.create(name='submit')
        models.ProjectType.objects.create(name='research-croris')
        models.Role.objects.create(name='lead')
        self.project_data = {
            'croris_id': 123,
            'croris_identifier': 'TEST-CRO-123',
            'croris_institute': [{'class': 'nositelj', 'name': 'Test institute'}],
            'name': 'CroRIS test project',
            'reason': 'Resource request',
            'project_type': 'research-croris',
            'state': 'submit',
        }
        self.snapshot = {
            'person_info': {'lead_status': True},
            'projects_lead_info': [
                {'croris_id': 123, 'start': '01.09.2026', 'end': '31.08.2028'},
            ],
        }

    def submit(self, snapshot, **fields):
        with patch('backend.api.internal.view_projects.store.get', return_value=snapshot):
            return self.client.post(self.endpoint, {**self.project_data, **fields}, format='json')

    def test_saves_both_date_pairs_from_the_registry(self):
        response = self.submit(self.snapshot)
        self.assertEqual(response.status_code, 201, response.data)
        project = models.Project.objects.get(croris_id=123)
        self.assertEqual(project.date_start, date(2026, 9, 1))
        self.assertEqual(project.croris_start, project.date_start)
        self.assertEqual(project.date_end, date(2028, 8, 31))
        self.assertEqual(project.croris_end, project.date_end)

    def test_rejects_dates_that_differ_from_the_registry(self):
        for field in ('date_start', 'date_end', 'croris_start', 'croris_end'):
            with self.subTest(field=field):
                response = self.submit(self.snapshot, **{field: '2027-01-01'})
                self.assertEqual(response.status_code, 400, response.data)
        self.assertFalse(models.Project.objects.exists())

    def test_unavailable_registry_dates_prevent_creation(self):
        self.assertEqual(self.submit(None).status_code, 503)
        self.snapshot['projects_lead_info'][0]['end'] = None
        self.assertEqual(self.submit(self.snapshot).status_code, 503)
        self.assertFalse(models.Project.objects.exists())

    def test_general_endpoint_rejects_croris_submissions(self):
        response = self.client.post(
            '/api/v1/internal/projects-general/', self.project_data, format='json'
        )
        self.assertEqual(response.status_code, 400, response.data)
        self.assertFalse(models.Project.objects.exists())
