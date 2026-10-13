"""Opt-in SQL instrumentation for requests and management commands."""

import logging
from time import perf_counter

from django.conf import settings
from django.db import connections
from django.db.backends.signals import connection_created

logger = logging.getLogger('hrzoosignup.sql')


def log_query(execute, sql, params, many, context):
    """Django execution wrapper; never interpolate or consume parameters."""
    started = perf_counter()
    status = 'ok'
    try:
        return execute(sql, params, many, context)
    except BaseException:
        status = 'error'
        raise
    finally:
        logger.debug(
            'alias=%s duration_ms=%.3f many=%s status=%s sql=%s',
            context['connection'].alias,
            (perf_counter() - started) * 1000,
            many,
            status,
            sql,
        )


def attach_query_hook(sender, connection, **kwargs):
    # Wrappers belong to the Django connection, surviving DB reconnects.
    if log_query not in connection.execute_wrappers:
        connection.execute_wrappers.append(log_query)


def install_query_logging():
    """Install once per connection, including connections in new threads."""
    if not getattr(settings, 'DB_LOG_SQL', False):
        return

    connection_created.connect(
        attach_query_hook,
        dispatch_uid='backend.sql_logging.attach_query_hook',
    )
    for connection in connections.all(initialized_only=True):
        attach_query_hook(sender=None, connection=connection)
