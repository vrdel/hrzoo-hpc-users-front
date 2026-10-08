from .models import UserProject
from backend import models
from backend.caching import invalidation
from backend.utils.gen_username import gen_username
from django.conf import settings
from django.db.models.signals import post_delete, post_save, pre_save
from django.dispatch import receiver
import logging

logger = logging.getLogger('hrzoosignup.tasks')
cache_logger = logging.getLogger('backend.caching.signals')


def generate_username(sender, instance, created, **kwargs):
    if kwargs['raw']:
        return

    if not instance.user.person_username and instance.project.state.name == 'approve':
        new_username = gen_username(instance.user.first_name, instance.user.last_name)
        instance.user.person_username = new_username
        logger.info(f"Generated username {new_username} for {instance.user.username}")
        instance.user.save()


# post_save.connect(generate_username, sender=UserProject)


@receiver(post_save, sender=settings.AUTH_USER_MODEL,
          dispatch_uid='backend.invalidate_user_saved')
@receiver(post_delete, sender=settings.AUTH_USER_MODEL,
          dispatch_uid='backend.invalidate_user_deleted')
def invalidate_user_responses(sender, instance, **kwargs):
    # Fixture imports run offline and must not contact the cache.
    if kwargs.get('raw'):
        return
    # Includes staff command/admin edits and authentication profile updates.
    if (kwargs.get('signal') is post_save
            and not getattr(instance, '_cache_user_changed', True)):
        return
    cache_logger.debug('Cache invalidation triggered: model=User event=%s',
                 'save' if kwargs.get('signal') is post_save else 'delete')
    invalidation.user_changed()


# Cover ordinary saves, admin writes, cascades, and legacy commands through the
# same domain API. Bulk inserts/updates still require explicit invalidation.
_MODEL_EVENTS = {
    models.User: None,  # Aggregate invalidation uses the dedicated receiver above.
    models.Project: invalidation.project_extension_changed,
    models.UserProject: invalidation.membership_changed,
    models.UserProjectHistory: invalidation.membership_history_changed,
    models.SSHPublicKey: invalidation.ssh_key_changed,
    models.ProjectExtend: invalidation.project_extension_changed,
    models.StaffComment: invalidation.staff_comment_changed,
    models.Role: invalidation.user_changed,
    models.State: invalidation.project_extension_changed,
    models.ProjectType: invalidation.project_extension_changed,
}


def _user_cache_changed(instance, update_fields):
    if instance._state.adding:
        return True
    # These authentication fields are not part of any shared cached response.
    # last_login remains live in the uncached session/user-detail responses.
    excluded = instance.get_deferred_fields() | {'last_login', 'password'}
    fields = []
    for field in instance._meta.concrete_fields:
        if field.primary_key or field.attname in excluded:
            continue
        if update_fields is not None and not {field.name, field.attname}.intersection(update_fields):
            continue
        fields.append(field.attname)
    if not fields:
        return False
    previous = models.User.objects.filter(pk=instance.pk).values(*fields).first()
    changed = [field for field in fields
               if previous is None or previous[field] != getattr(instance, field)]
    if changed:
        # Field names only: no identifiers, profile values, or credentials.
        cache_logger.debug('Cache-relevant user fields changed: %s', ','.join(sorted(changed)))
    return bool(changed)


@receiver(pre_save, sender=settings.AUTH_USER_MODEL,
          dispatch_uid='backend.cache_capture.backend.User')
def capture_user_cache_change(sender, instance, **kwargs):
    if kwargs.get('raw'):
        return
    # Recompute on every save; the same instance may be saved repeatedly.
    instance._cache_user_changed = _user_cache_changed(
        instance, kwargs.get('update_fields'))
    if not instance._cache_user_changed:
        cache_logger.debug('Cache invalidation skipped: model=User unchanged profile or authentication-only save')


def invalidate_model_responses(sender, instance, **kwargs):
    # loaddata (including fastloaddata's ordinary records) uses raw saves.
    if kwargs.get('raw'):
        return
    event = _MODEL_EVENTS[sender]
    # User aggregate responses are already covered by the receiver above.
    if event is not None:
        cache_logger.debug('Cache invalidation triggered: model=%s event=%s',
                           sender.__name__, 'save' if kwargs.get('signal') is
                           post_save else 'delete')
        event()


for model in _MODEL_EVENTS:
    for signal in (post_save, post_delete):
        signal.connect(invalidate_model_responses, sender=model, weak=False,
                       dispatch_uid=f'backend.cache_invalidate.{model._meta.label}')
