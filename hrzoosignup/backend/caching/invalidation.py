"""Shared, best-effort invalidation for user-related response caches.

Call these after a successful mutation. In an atomic block deletion waits for
the outermost commit; rolled-back mutations do not evict shared responses.
Usage responses are refreshed separately by the cache_usage command.
Bulk user updates must call user_changed() explicitly (Django emits no signal).
"""

from functools import partial

from django.db import transaction

from . import entries, store


# One dependency mapping for views, commands, signals, and admin writes.
MEMBERSHIP_ENTRIES = tuple(entry.key() for entry in (
    entries.EXTERNAL_MEMBERSHIPS, entries.USERS, entries.INACTIVE_USERS,
    entries.PROJECTS, entries.PROJECT_EXTENSIONS,
))
SSH_KEY_ENTRIES = tuple(entry.key() for entry in (
    entries.EXTERNAL_SSH_KEYS, entries.USERS, entries.INACTIVE_USERS, entries.PROJECTS,
))
USER_ENTRIES = tuple(dict.fromkeys(
    MEMBERSHIP_ENTRIES + SSH_KEY_ENTRIES + (entries.STAFF_USERS.key(),)
))


def _invalidate(keys):
    # Snapshot lazy iterables now; store.delete_keys deduplicates at commit.
    keys = tuple(keys)
    if keys:
        transaction.on_commit(partial(store.delete_keys, keys))


def user_changed():
    _invalidate(USER_ENTRIES)


def membership_changed():
    _invalidate(MEMBERSHIP_ENTRIES)


def ssh_key_changed():
    _invalidate(SSH_KEY_ENTRIES)


def project_changed():
    _invalidate(MEMBERSHIP_ENTRIES)


def project_extension_changed():
    # Applying or deleting an extension can also change project state/dates.
    _invalidate(MEMBERSHIP_ENTRIES)


def project_calendar_changed():
    project_changed()


def membership_history_changed():
    _invalidate((entries.INACTIVE_USERS.key(),))


def staff_comment_changed():
    _invalidate((entries.PROJECTS.key(),))
