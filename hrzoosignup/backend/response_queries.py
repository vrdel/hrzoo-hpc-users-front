"""Related data required by nested API response serializers.

These functions return fresh, lazy querysets; they do not cache response data.
"""
from django.db.models import Exists, OuterRef, Prefetch

from backend import models


def users_with_sshkeys():
    return models.User.objects.annotate(
        has_sshkeys=Exists(
            models.SSHPublicKey.objects.filter(user_id=OuterRef('pk'))
        )
    )


def users_for_response():
    # A reverse FK prefetch reuses the parent user, including its SSH annotation.
    return users_with_sshkeys().prefetch_related(
        Prefetch(
            'userproject_set',
            queryset=models.UserProject.objects.select_related(
                'role', 'project__state', 'project__project_type'
            ),
        )
    )


def sshkeys_for_response():
    return models.SSHPublicKey.objects.prefetch_related(
        Prefetch('user', queryset=users_with_sshkeys())
    )
