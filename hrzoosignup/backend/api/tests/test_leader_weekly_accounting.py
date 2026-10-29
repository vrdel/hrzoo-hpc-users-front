import datetime
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

import pandas as pd
from django.test import SimpleTestCase, override_settings

from backend.api.internal import view_accounting as accounting


@override_settings(TIME_ZONE="Europe/Zagreb")
class LeaderWeeklyAccountingTests(SimpleTestCase):
    def frame(self, rows):
        defaults = {
            "project": "project-a", "resource": "supek", "user": "member",
            "project_start": datetime.date(2026, 1, 1),
            "project_end": datetime.date(2026, 12, 31), "bogus_end": None,
            "end_time": pd.Timestamp("2026-10-05T21:59:59Z"),
            "cpuh": 0, "gpuh": 0, "jupyter_cpuh": None, "jupyter_gpuh": None,
            "storage_user_mb": None, "storage_user_nfiles": None,
        }
        return pd.DataFrame([{**defaults, **row} for row in rows])

    def projects(self):
        users = MagicMock()
        users.all.return_value = [
            SimpleNamespace(person_username="member", first_name="Ana", last_name="Example",
                            person_institution="Institute"),
            SimpleNamespace(person_username="excluded", first_name="Other", last_name="Member",
                            person_institution=""),
        ]
        return [SimpleNamespace(identifier="project-a", name="Project A", users=users)]

    def test_project_and_per_user_weekly_totals_preserve_scope_and_cloud_rules(self):
        df = self.frame([
            {"cpuh": 4, "gpuh": 2},
            {"user": "excluded", "cpuh": 6},
            {"end_time": pd.Timestamp("2026-10-12T21:59:59Z"), "cpuh": 8, "gpuh": 3},
            {"resource": "cloud", "user": None, "cpuh": 12},
        ])
        with patch.object(accounting, "date_today", return_value=pd.Timestamp("2026-10-19T00:00:00Z")):
            totals = accounting._usage_by_period(df)
            per_user = accounting._per_user_project_info(self.projects(), df)
        self.assertEqual(totals["supek"]["weekly"]["cpuh"][0], {
            "month": "10/2026", "week": "2026-10-05", "project-a": 10,
        })
        user = per_user["project-a"]["supek"]
        self.assertEqual(user["weekly"]["cpuh"][0], {
            "month": "10/2026", "week": "2026-10-05", "Ana Example": 4,
        })
        self.assertEqual(user["weekly_cumulative"]["cpuh"][1]["Ana Example"], 12)
        self.assertEqual(user["weekly"]["gpuh"][1]["Ana Example"], 3)
        self.assertIn("cloud", totals)
        self.assertNotIn("cloud", per_user["project-a"])
        self.assertEqual(per_user["projects_mapping"], {"project-a": "Project A"})

    def test_combined_warmer_reuses_frame_and_matches_both_leader_builders(self):
        df = self.frame([{"cpuh": 4, "gpuh": 2}])
        records = object()
        with patch.object(accounting, "_leader_records", return_value=(self.projects(), records)), \
                patch.object(accounting, "_usage_frame", return_value=df) as load_frame, \
                patch.object(accounting, "date_today", return_value=pd.Timestamp("2026-10-19T00:00:00Z")):
            combined = accounting.usage4leader("leader")
            load_frame.assert_called_once_with(records)
            separate = (accounting.usage4project_per_user("leader"), accounting.usage4project("leader"))
        self.assertEqual(combined, separate)
        self.assertIn("weekly", combined[0]["project-a"]["supek"])
        self.assertIn("weekly_cumulative", combined[1]["supek"])

    def test_monthly_usage_with_no_qualifying_week_keeps_empty_weekly_modes(self):
        df = self.frame([
            {"cpuh": .6},
            {"cpuh": .6, "end_time": pd.Timestamp("2026-10-12T21:59:59Z")},
        ])
        with patch.object(accounting, "date_today", return_value=pd.Timestamp("2026-10-19T00:00:00Z")):
            result = accounting._usage_by_period(df)["supek"]
        self.assertEqual(result["monthly"]["cpuh"][0]["project-a"], 1)
        self.assertEqual(result["weekly"], {})
        self.assertEqual(result["weekly_cumulative"], {})
