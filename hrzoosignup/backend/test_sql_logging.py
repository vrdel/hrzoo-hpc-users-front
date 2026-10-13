"""Run with a minimal Django configuration; no PostgreSQL server required."""

from unittest import TestCase
from unittest.mock import Mock, patch

from django.db import connections
from django.db.backends.signals import connection_created
from django.test import override_settings

from backend.sql_logging import attach_query_hook, install_query_logging, log_query


class SQLLoggingTests(TestCase):
    def tearDown(self):
        connection_created.disconnect(
            dispatch_uid='backend.sql_logging.attach_query_hook',
        )
        for connection in connections.all(initialized_only=True):
            if log_query in connection.execute_wrappers:
                connection.execute_wrappers.remove(log_query)

    def test_result_and_parameters_preserved(self):
        execute = Mock(return_value=object())
        params = iter([(1,), (2,)])
        context = {'connection': Mock(alias='default')}
        with self.assertLogs('hrzoosignup.sql', level='DEBUG') as logs:
            result = log_query(execute, 'SELECT %s', params, True, context)
        self.assertIs(result, execute.return_value)
        execute.assert_called_once_with('SELECT %s', params, True, context)
        self.assertEqual(list(params), [(1,), (2,)])
        self.assertIn('many=True status=ok sql=SELECT %s', logs.output[0])
        self.assertIn('duration_ms=', logs.output[0])

    def test_failure_is_logged_and_reraised(self):
        error = ValueError('private parameter')
        with self.assertLogs('hrzoosignup.sql', level='DEBUG') as logs:
            with self.assertRaises(ValueError) as raised:
                log_query(Mock(side_effect=error), 'SELECT %s', ['secret'], False,
                          {'connection': Mock(alias='default')})
        self.assertIs(raised.exception, error)
        self.assertIn('status=error', logs.output[0])
        self.assertNotIn('secret', logs.output[0])
        self.assertNotIn('private parameter', logs.output[0])

    @override_settings(DB_LOG_SQL=False)
    def test_disabled_does_not_install(self):
        with patch('backend.sql_logging.connection_created.connect') as connect:
            install_query_logging()
        connect.assert_not_called()
        self.assertNotIn(log_query, connections['default'].execute_wrappers)

    @override_settings(DB_LOG_SQL=True, DEBUG=False)
    def test_sqlite_execution_and_idempotent_registration(self):
        connection = connections['default']
        install_query_logging()
        install_query_logging()
        attach_query_hook(sender=None, connection=connection)
        self.assertEqual(connection.execute_wrappers.count(log_query), 1)
        with self.assertLogs('hrzoosignup.sql', level='DEBUG') as logs:
            with connection.cursor() as cursor:
                cursor.execute('SELECT %s', [42])
                self.assertEqual(cursor.fetchone(), (42,))
        self.assertEqual(len(logs.output), 1)
        self.assertIn('alias=default', logs.output[0])

    @override_settings(DB_LOG_SQL=True)
    def test_new_connections_receive_hook(self):
        install_query_logging()
        connection = Mock(execute_wrappers=[])
        connection_created.send(sender=type(connection), connection=connection)
        connection_created.send(sender=type(connection), connection=connection)
        self.assertEqual(connection.execute_wrappers, [log_query])
