import json
import tempfile
from concurrent.futures import Future
from io import StringIO
from pathlib import Path
from unittest.mock import patch

from django.core.management.base import CommandError
from django.test import SimpleTestCase

from backend.management.commands import fastloaddata


class FastLoadDataTests(SimpleTestCase):
    def run_import(self, records, only_resource_usage=False, memory_mib=None, worker_memory_mib=None, workers=2):
        imported_usage = []
        imported_other = []
        chunk_paths = []
        output = StringIO()
        command = fastloaddata.Command(stdout=output)

        def load_usage(path, **options):
            chunk_paths.append(path)
            chunk = [json.loads(line) for line in Path(path).read_text().splitlines()]
            imported_usage.extend(chunk)
            return len(chunk)

        def submit(worker, path, *args):
            result = Future()
            result.set_result(worker(path, *args))
            return result

        def load_other(name, path, **options):
            self.assertEqual(name, 'loaddata')
            imported_other.extend(json.loads(line) for line in Path(path).read_text().splitlines())

        with tempfile.TemporaryDirectory() as directory:
            fixture = Path(directory) / 'fixture.json'
            fixture.write_text(json.dumps(records))
            arguments = [str(fixture), '--workers', str(workers)]
            if only_resource_usage:
                arguments.append('--only-resource-usage')
            if memory_mib is not None:
                arguments.extend(['--max-memory-mib', str(memory_mib)])
            if worker_memory_mib is not None:
                arguments.extend(['--worker-max-memory-mib', str(worker_memory_mib)])
            options = vars(command.create_parser('hzsi-manage', 'fastloaddata').parse_args(arguments))
            with patch.object(fastloaddata, 'call_command', side_effect=load_other) as loaddata, \
                    patch.object(fastloaddata, 'ProcessPoolExecutor') as pool, \
                    patch.object(fastloaddata, '_bulk_insert_from_file', side_effect=load_usage), \
                    patch.object(fastloaddata, '_memory_ceiling') as ceiling, \
                    patch('django.db.connections.close_all'), \
                    patch.object(command, '_reset_sequence') as reset:
                pool.return_value.__enter__.return_value.submit.side_effect = submit
                command.handle(**options)
                expected_limits = [memory_mib]
                if worker_memory_mib is not None:
                    expected_limits.extend([worker_memory_mib] * len(chunk_paths))
                self.assertEqual([call.args[0] for call in ceiling.call_args_list], expected_limits)

        for path in chunk_paths:
            self.assertFalse(Path(path).exists())
        return imported_usage, imported_other, loaddata, pool, reset, output.getvalue()

    def fixture(self):
        return [
            {'model': 'backend.user', 'pk': 1, 'fields': {'username': 'member'}},
            {'model': 'backend.project', 'pk': 2, 'fields': {'identifier': 'project-a'}},
            {'model': 'backend.resourceusage', 'pk': 3, 'fields': {
                'user': 1, 'project': 2, 'resource_name': 'supek',
                'accounting_record': {'storage_user_mb': 144},
            }},
            {'model': 'backend.resourceusage', 'pk': 4, 'fields': {
                'user': 1, 'project': 2, 'resource_name': 'supek',
                'accounting_record': {'cpuh': 8},
            }},
        ]

    def test_only_resource_usage_skips_other_models_and_keeps_foreign_keys(self):
        records = self.fixture()
        usage, other, loaddata, pool, reset, output = self.run_import(records, True)
        self.assertEqual(usage, records[2:])
        self.assertEqual(other, [])
        loaddata.assert_not_called()
        pool.assert_called_once_with(max_workers=2)
        reset.assert_called_once_with()
        self.assertIn('Skipping 2 non-ResourceUsage records', output)

    def test_default_import_still_loads_all_models(self):
        records = self.fixture()
        usage, other, loaddata, pool, reset, output = self.run_import(records)
        self.assertEqual(usage, records[2:])
        self.assertEqual(other, records[:2])
        loaddata.assert_called_once()
        reset.assert_called_once_with()

    def test_only_resource_usage_with_no_matching_records_does_not_load_anything(self):
        usage, other, loaddata, pool, reset, output = self.run_import(self.fixture()[:2], True)
        self.assertEqual(usage, [])
        self.assertEqual(other, [])
        loaddata.assert_not_called()
        pool.assert_not_called()
        reset.assert_not_called()

    def test_memory_ceiling_uses_one_process(self):
        records = self.fixture()
        usage, other, _, pool, reset, _ = self.run_import(records, memory_mib=1024)
        self.assertEqual(usage, records[2:])
        self.assertEqual(other, records[:2])
        pool.assert_not_called()
        reset.assert_called_once_with()

    def test_worker_memory_ceiling_preserves_parallel_import(self):
        records = self.fixture()
        usage, other, _, pool, reset, output = self.run_import(records, worker_memory_mib=512)
        self.assertCountEqual(usage, records[2:])
        self.assertEqual(other, records[:2])
        pool.assert_called_once_with(max_workers=2)
        self.assertEqual(pool.return_value.__enter__.return_value.submit.call_count, 2)
        reset.assert_called_once_with()
        self.assertIn('512 MiB of address space per worker', output)

    def test_worker_memory_ceiling_with_one_worker_still_uses_a_child_process(self):
        records = self.fixture()
        usage, _, _, pool, _, _ = self.run_import(records, worker_memory_mib=512, workers=1)
        self.assertEqual(usage, records[2:])
        pool.assert_called_once_with(max_workers=1)

    def test_fixture_records_can_cross_read_boundaries(self):
        records = self.fixture()
        records[0]['fields']['username'] = 'Ž' * 100
        with patch.object(fastloaddata, 'READ_SIZE', 11):
            self.assertEqual(list(fastloaddata._fixture_records(StringIO(json.dumps(records)))), records)

    def test_fixture_rejects_trailing_data(self):
        with self.assertRaises(CommandError):
            list(fastloaddata._fixture_records(StringIO('[{}] {}')))
