"""Idempotent local accounts/data; no auth bypass or test HTTP endpoints."""
import datetime
import json
import os
from pathlib import Path

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "hrzoosignup.e2e_settings")
import django
django.setup()
from django.conf import settings
from django.core.management import call_command
from django.utils import timezone
from backend import models

if settings.SETTINGS_MODULE != "hrzoosignup.e2e_settings" or os.environ.get("HZSI_E2E") != "1":
    raise RuntimeError("Seed is restricted to the isolated browser-test configuration")

call_command("migrate", interactive=False, verbosity=0)
for name in ("roles", "states", "project-types", "counter"):
    call_command("loaddata", name, verbosity=0)
accounts = json.loads(Path(__file__).with_name("accounts.json").read_text())
users = {}
for role, values in accounts.items():
    user, _ = models.User.objects.update_or_create(
        username=values["username"], defaults={
            "first_name": values["first_name"], "last_name": values["last_name"],
            "email": f"{role}@example.invalid", "person_mail": f"{role}@example.invalid",
            "person_uniqueid": f"{role}@example.invalid", "person_type": "local",
            "person_institution": "Browser Test Institute", "person_oib": "",
            "status": True, "mailinglist_subscribe": False,
            "is_active": True, "is_staff": role == "staff", "is_superuser": False,
        },
    )
    user.set_password(values["password"])
    user.save()
    users[role] = user
project, _ = models.Project.objects.update_or_create(identifier="e2e-project", defaults={
    "name": "Browser test project", "institute": "Browser Test Institute",
    "reason": "Deterministic browser smoke data", "is_active": False,
    "state": models.State.objects.get(name="submit"),
    "project_type": models.ProjectType.objects.get(name="practical"),
    "date_start": datetime.date.today(), "date_end": datetime.date(2027, 1, 31),
    "date_submitted": timezone.now(), "resources_type": [], "resources_numbers": {},
    "science_field": [], "staff_resources_type": [],
})
models.UserProject.objects.update_or_create(project=project, user=users["regular"], defaults={
    "role": models.Role.objects.get(name="lead"),
})
print("Browser test accounts and project are ready")
