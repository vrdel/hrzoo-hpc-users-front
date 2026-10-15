from collections import Counter
import re

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction
from django.db.models import Exists, OuterRef

from backend.caching import invalidation
from backend.models import Project, SSHPublicKey
from backend.utils.gen_username import username_base


class Command(BaseCommand):
    help = (
        'Remove unnecessary username suffixes for Merlin project members or users '
        'without SSH keys. Preview changes unless --yes is supplied.'
    )

    def add_arguments(self, parser):
        parser.add_argument(
            '--yes', action='store_true', dest='confirmed_yes',
            help='Apply the proposed username changes',
        )

    @transaction.atomic
    def handle(self, *args, **options):
        apply_changes = options['confirmed_yes']
        user_model = get_user_model()
        users = user_model.objects.order_by('pk').annotate(
            has_ssh_keys=Exists(SSHPublicKey.objects.filter(user_id=OuterRef('pk'))),
            has_merlin_project=Exists(Project.objects.filter(
                users=OuterRef('pk'), approved_by__username='merlin@srce.hr',
            )),
        )
        if apply_changes:
            users = users.select_for_update()
        users = list(users)
        # Include every user, including those outside the repair scope, and
        # reserve proposed names during dry runs just as during real updates.
        occupied = Counter(user.person_username for user in users)
        changed = 0
        for user in users:
            if user.is_staff or user.is_superuser:
                continue
            if user.has_ssh_keys and not user.has_merlin_project:
                continue
            old = user.person_username
            if not old:
                continue
            try:
                base = username_base(user.first_name, user.last_name)
            except IndexError:
                self.stdout.write(f'Skipping {user.username}: first name has no usable characters')
                continue
            suffix = old[len(base):]
            if not old.startswith(base) or not re.fullmatch(r'[0-9]+', suffix):
                continue

            occupied[old] -= 1
            candidate = base
            number = 0
            while occupied[candidate]:
                number += 1
                candidate = f'{base}{number}'
            # Repair only towards a smaller suffix, never increase one.
            if candidate == old or (number >= int(suffix) and candidate != base):
                occupied[old] += 1
                continue
            occupied[candidate] += 1
            changed += 1
            if apply_changes:
                user.person_username = candidate
                user_model.objects.filter(pk=user.pk).update(person_username=candidate)
            action = 'Changed' if apply_changes else 'Would change'
            self.stdout.write(f'{action} {user.username}: {old} -> {candidate}')

        if changed and apply_changes:
            invalidation.user_changed()
        action = 'Changed' if apply_changes else 'Would change'
        self.stdout.write(f'{action} {changed} username(s)')
