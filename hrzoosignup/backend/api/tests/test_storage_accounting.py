import datetime
from unittest.mock import MagicMock, patch

import pandas as pd
from django.test import SimpleTestCase, override_settings

from backend.api.internal import view_accounting as accounting


@override_settings(TIME_ZONE="Europe/Zagreb")
class StorageAccountingTests(SimpleTestCase):
    def frame(self, rows):
        defaults = {
            "project": "project-a", "resource": "supek", "user": "member",
            "project_start": datetime.date(2026, 1, 1),
            "project_end": datetime.date(2026, 12, 31), "bogus_end": None,
            "end_time": pd.Timestamp("2026-10-05T21:59:59Z"),
            "cpuh": None, "gpuh": None, "jupyter_cpuh": None, "jupyter_gpuh": None,
            "storage_user_mb": None, "storage_user_nfiles": None,
        }
        return pd.DataFrame([{**defaults, **row} for row in rows])

    def test_latest_daily_snapshot_is_not_summed_across_projects_or_imports(self):
        df = self.frame([
            {"storage_user_mb": 200, "storage_user_nfiles": 20},
            {"project": "project-b", "storage_user_mb": 144, "storage_user_nfiles": 0},
            {"end_time": pd.Timestamp("2026-10-06T21:59:59Z"),
             "storage_user_mb": 100, "storage_user_nfiles": 10},
            {"resource": "cloud", "storage_user_mb": 50},
            {"cpuh": 8, "gpuh": 2},
        ])
        self.assertEqual(accounting._generate_storage_usage(df), {
            "supek": [
                {"date": "2026-10-05", "month": "10/2026",
                 "storage_user_mb": 144, "storage_user_nfiles": 0},
                {"date": "2026-10-06", "month": "10/2026",
                 "storage_user_mb": 100, "storage_user_nfiles": 10},
            ],
            "cloud": [{"date": "2026-10-05", "month": "10/2026", "storage_user_mb": 50}],
        })

    def test_local_calendar_date_and_small_values_are_preserved(self):
        df = self.frame([
            {"end_time": pd.Timestamp("2026-10-05T22:30:00Z"),
             "storage_user_mb": 1, "storage_user_nfiles": 0},
        ])
        self.assertEqual(accounting._generate_storage_usage(df)["supek"], [
            {"date": "2026-10-06", "month": "10/2026",
             "storage_user_mb": 1, "storage_user_nfiles": 0},
        ])

    def test_compute_only_and_empty_frames_have_no_storage(self):
        self.assertEqual(accounting._generate_storage_usage(self.frame([{"cpuh": 8}])), {})
        self.assertEqual(accounting._generate_storage_usage(pd.DataFrame()), {})

    def test_storage_is_personal_only_and_compute_values_are_unchanged(self):
        df = self.frame([
            {"storage_user_mb": 144, "storage_user_nfiles": 253},
            {"cpuh": 8, "gpuh": 2},
        ])
        with patch.object(accounting, "_usage_frame", return_value=df), \
                patch.object(accounting, "_get_dates", return_value=[datetime.date(2026, 10, 1)]):
            leader = accounting._project_info(None)
            personal = accounting._project_info(None, include_storage=True)
        self.assertNotIn("storage", leader)
        for mode in ("monthly", "cumulative"):
            self.assertEqual(personal["supek"][mode], leader["supek"][mode])
        self.assertNotIn("weekly", leader["supek"])
        self.assertIn("weekly", personal["supek"])
        self.assertEqual(personal["supek"]["monthly"]["cpuh"], [
            {"month": "10/2026", "project-a": 8}
        ])
        self.assertIn("storage", personal)

    def test_personal_builder_returns_storage_even_without_compute_usage(self):
        records = MagicMock()
        records.filter.return_value.order_by.return_value = records
        memberships = MagicMock()
        memberships.filter.return_value.values_list.return_value = [("project-a", "A")]
        with patch.object(accounting.models, "ResourceUsage", create=True) as model, \
                patch.object(accounting.models, "UserProject", create=True) as membership, \
                patch.object(accounting, "_usage_frame", return_value=self.frame([
                    {"storage_user_mb": 0, "storage_user_nfiles": 0}
                ])), \
                patch.object(accounting, "_get_dates", return_value=[datetime.date(2026, 10, 1)]):
            model.objects = records
            membership.objects = memberships
            result = accounting.usage4user("login-user")
        records.filter.assert_called_once_with(user__username="login-user")
        records.filter.return_value.order_by.assert_called_once_with("end_time", "pk")
        self.assertEqual(set(result), {"storage", "projects_mapping"})
        self.assertEqual(result["storage"]["supek"][0]["storage_user_mb"], 0)

    def test_weekly_compute_uses_local_monday_boundaries_and_cumulative_values(self):
        df = self.frame([
            {"end_time": pd.Timestamp("2026-10-04T21:59:59Z"), "cpuh": 4, "gpuh": 2},
            {"end_time": pd.Timestamp("2026-10-04T22:00:00Z"), "cpuh": 6, "gpuh": 3},
        ])
        dates = [datetime.date(2026, 9, 28), datetime.date(2026, 10, 5)]
        result = accounting._generate_usage(df, dates, weekly=True)["supek"]
        self.assertEqual(result["weekly"]["cpuh"], [
            {"month": "09/2026", "week": "2026-09-28", "project-a": 4},
            {"month": "10/2026", "week": "2026-10-05", "project-a": 6},
        ])
        self.assertEqual(result["weekly_cumulative"]["cpuh"][-1]["project-a"], 10)
        self.assertEqual(result["weekly"]["gpuh"][-1]["project-a"], 3)

    def test_week_axis_includes_empty_weeks_and_crosses_calendar_year(self):
        df = self.frame([{"end_time": pd.Timestamp("2025-12-31T22:59:59Z")}])
        with patch.object(accounting, "date_today", return_value=pd.Timestamp("2026-01-12T00:00:00Z")):
            dates = accounting._get_weeks(df)
        self.assertEqual(dates, [datetime.date(2025, 12, 29),
                                 datetime.date(2026, 1, 5), datetime.date(2026, 1, 12)])

    def test_weekly_jupyter_fields_project_end_and_fractional_threshold(self):
        df = self.frame([
            {"resource": "jupyter", "jupyter_cpuh": .6, "jupyter_gpuh": 2,
             "project_end": datetime.date(2026, 10, 11)},
            {"resource": "jupyter", "jupyter_cpuh": .6, "jupyter_gpuh": 0,
             "project_end": datetime.date(2026, 10, 11)},
        ])
        result = accounting._generate_usage(df, [datetime.date(2026, 10, 5),
                                                  datetime.date(2026, 10, 12)], weekly=True)["jupyter"]
        self.assertEqual(result["weekly"]["cpuh"][0]["project-a"], 1)
        self.assertEqual(result["weekly"]["gpuh"][0]["project-a"], 2)
        self.assertEqual(result["weekly_cumulative"]["cpuh"][1], {
            "month": "10/2026", "week": "2026-10-12",
        })
