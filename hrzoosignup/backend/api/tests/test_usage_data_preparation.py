import json
import unittest
from unittest.mock import patch

from backend.utils import usage_data_preparation as preparation


class UsageDataFrameTests(unittest.TestCase):
    def prepare(self, rows, resource="supek"):
        usage = preparation.Usage.__new__(preparation.Usage)
        usage.resource = resource
        usage.users = {}
        usage.projects = {}
        usage.missing_users = []
        usage.missing_projects = []
        with patch.object(usage, "_users", return_value=({}, set())), \
                patch.object(usage, "_projects", return_value=({}, set())):
            return usage.create_dataframe(rows)

    def storage(self, **values):
        return {"user": "member", "end_time": 1791237599, **values}

    def test_storage_only_chunks_have_no_compute_fields(self):
        for resource in ("supek", "padobran", "cloud", "galaxy", "jupyter"):
            with self.subTest(resource=resource), \
                    patch.object(preparation, "_calculate_cpuh", side_effect=AssertionError), \
                    patch.object(preparation, "_calculate_cloud_cpuh", side_effect=AssertionError), \
                    patch.object(preparation, "_calculate_gpuh", side_effect=AssertionError):
                df = self.prepare([
                    self.storage(storage_user_mb=5081399, storage_user_nfiles=460622)
                ], resource)
                self.assertTrue({"cpuh", "gpuh", "ngpus"}.isdisjoint(df.columns))
                self.assertEqual(json.loads(df.iloc[0]["job_data"]), {
                    "storage_user_mb": 5081399, "storage_user_nfiles": 460622,
                })

    def test_zero_in_either_storage_field_is_a_storage_record(self):
        for field in ("storage_user_mb", "storage_user_nfiles",
                      "storage_project_mb", "storage_project_nfiles"):
            with self.subTest(field=field):
                df = self.prepare([self.storage(**{field: 0})])
                self.assertEqual(json.loads(df.iloc[0]["job_data"]), {field: 0})

    def test_project_storage_retains_fields_without_adding_compute_fields(self):
        df = self.prepare([{
            "project": "project-a", "end_time": 1791237599,
            "storage_project_mb": 144, "storage_project_nfiles": 253,
        }])
        self.assertIsNone(df.iloc[0]["user"])
        self.assertTrue({"cpuh", "gpuh", "ngpus"}.isdisjoint(df.columns))
        self.assertEqual(json.loads(df.iloc[0]["job_data"]), {
            "storage_project_mb": 144, "storage_project_nfiles": 253,
        })

    def test_mixed_chunks_preserve_compute_hours_and_omit_them_from_storage(self):
        for resource, counts in (("supek", {"ncpus": "8"}),
                                 ("cloud", {"vcpus": "8"})):
            for storage_first in (True, False):
                with self.subTest(resource=resource, storage_first=storage_first):
                    storage = self.storage(storage_user_mb=144, storage_user_nfiles=253)
                    compute = {
                        "user": "member", "end_time": 1791237599,
                        "start_time": "1791233999", "started_at": "1791233999",
                        "ended_at": None, "ngpus": "2", **counts,
                    }
                    if resource == "supek":
                        compute["walltime"] = "3600"
                    rows = [storage, compute] if storage_first else [compute, storage]
                    df = self.prepare(rows, resource)
                    storage_index, compute_index = (0, 1) if storage_first else (1, 0)
                    stored = json.loads(df.iloc[storage_index]["job_data"])
                    self.assertTrue({"cpuh", "gpuh", "ngpus"}.isdisjoint(stored))
                    self.assertEqual(stored["storage_user_mb"], 144)
                    self.assertEqual(stored["storage_user_nfiles"], 253)
                    job = json.loads(df.iloc[compute_index]["job_data"])
                    self.assertEqual(job["cpuh"], 8)
                    self.assertEqual(job["gpuh"], 2)
