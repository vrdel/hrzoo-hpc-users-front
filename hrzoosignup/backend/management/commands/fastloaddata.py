import json
import os
import tempfile
import time
from argparse import ArgumentTypeError
from concurrent.futures import ProcessPoolExecutor, as_completed
from contextlib import ExitStack
from pathlib import Path

import django
from django.apps import apps
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError
from django.db import connection, connections


RESOURCE_USAGE_MODEL = 'backend.resourceusage'
BATCH_SIZE = 5000
READ_SIZE = 64 * 1024


def _fixture_records(stream):
    """Read one object at a time from a Django JSON array fixture."""
    decoder = json.JSONDecoder()
    buffer = ''
    offset = 0

    def peek():
        nonlocal buffer, offset
        while True:
            while offset < len(buffer) and buffer[offset] in ' \t\r\n':
                offset += 1
            if offset < len(buffer):
                return buffer[offset]
            buffer = stream.read(READ_SIZE)
            offset = 0
            if not buffer:
                return None

    if peek() != '[':
        raise CommandError('Expected a JSON array fixture')
    offset += 1
    if peek() != ']':
        while True:
            if peek() != '{':
                raise CommandError('Expected an object in the JSON fixture array')
            buffer = buffer[offset:]
            offset = 0
            while True:
                try:
                    record, offset = decoder.raw_decode(buffer)
                    break
                except json.JSONDecodeError as exc:
                    more = stream.read(READ_SIZE)
                    if not more:
                        raise CommandError(f'Invalid JSON fixture record: {exc.msg}') from exc
                    buffer += more
            yield record
            separator = peek()
            if separator == ']':
                break
            if separator != ',':
                raise CommandError('Expected a comma or closing bracket in the JSON fixture')
            offset += 1
    offset += 1
    if peek() is not None:
        raise CommandError('Unexpected data after the JSON fixture array')


def _bulk_insert_from_file(tmp_path):
    """Stream ResourceUsage rows from a JSON Lines file in bounded batches."""
    if not apps.ready:
        os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'hrzoosignup.settings')
        django.setup()

    from backend.models import ResourceUsage

    total = 0
    batch = []
    with open(tmp_path, encoding='utf-8') as stream:
        for line in stream:
            entry = json.loads(line)
            fields = entry['fields']
            batch.append(ResourceUsage(
                pk=entry['pk'],
                user_id=fields.get('user'),
                project_id=fields['project'],
                resource_name=fields.get('resource_name', ''),
                end_time=fields.get('end_time'),
                accounting_record=fields.get('accounting_record'),
            ))
            if len(batch) == BATCH_SIZE:
                ResourceUsage.objects.bulk_create(batch, batch_size=BATCH_SIZE, ignore_conflicts=True)
                total += len(batch)
                batch.clear()
    if batch:
        ResourceUsage.objects.bulk_create(batch, batch_size=BATCH_SIZE, ignore_conflicts=True)
        total += len(batch)
    return total


def _positive_int(value):
    try:
        number = int(value)
    except (ValueError, TypeError) as exc:
        raise ArgumentTypeError('expected a positive integer') from exc
    if number <= 0:
        raise ArgumentTypeError('expected a positive integer')
    return number


class Command(BaseCommand):
    help = 'Load a Django JSON fixture and bulk import ResourceUsage records'

    def add_arguments(self, parser):
        parser.add_argument('fixture', help='Path to the fixture file (JSON)')
        parser.add_argument('--workers', type=_positive_int, default=4,
                            help='Parallel ResourceUsage workers (default: 4)')
        parser.add_argument('--only-resource-usage', action='store_true',
                            help='Load only ResourceUsage records; referenced users and projects must already exist')

    def handle(self, *args, **options):
        started = time.monotonic()
        self.stdout.write(f'Loading fixture: {options["fixture"]}')
        with tempfile.TemporaryDirectory(prefix='fastload_') as directory:
            self._load(Path(directory), options)
        self.stdout.write(self.style.SUCCESS(f'Done in {time.monotonic() - started:.1f}s'))

    def _load(self, directory, options):
        workers = options['workers']
        only_usage = options['only_resource_usage']
        paths = [directory / f'usage_{index}.jsonl' for index in range(workers)]
        other_path = directory / 'other.jsonl'
        usage_count = other_count = 0

        with ExitStack() as stack:
            source = stack.enter_context(open(options['fixture'], encoding='utf-8'))
            usage_files = [stack.enter_context(path.open('w', encoding='utf-8')) for path in paths]
            other_file = None if only_usage else stack.enter_context(other_path.open('w', encoding='utf-8'))
            for record in _fixture_records(source):
                if record.get('model') == RESOURCE_USAGE_MODEL:
                    output = usage_files[usage_count % workers]
                    usage_count += 1
                else:
                    output = other_file
                    other_count += 1
                if output is not None:
                    json.dump(record, output, ensure_ascii=False)
                    output.write('\n')

        self.stdout.write(f'  ResourceUsage records: {usage_count}')
        if only_usage:
            self.stdout.write(f'  Skipping {other_count} non-ResourceUsage records')
        elif other_count:
            call_command('loaddata', str(other_path), verbosity=options['verbosity'])
        if not usage_count:
            return

        if workers == 1:
            processed = _bulk_insert_from_file(paths[0])
        else:
            connections.close_all()
            with ProcessPoolExecutor(max_workers=workers) as executor:
                futures = [executor.submit(_bulk_insert_from_file, path) for path in paths[:usage_count]]
                processed = 0
                for future in as_completed(futures):
                    try:
                        processed += future.result()
                    except Exception as exc:
                        raise CommandError(f'ResourceUsage import failed. Earlier inserts may already be committed: {exc}') from exc

        self._reset_sequence()
        self.stdout.write(self.style.SUCCESS(f'Processed {processed} ResourceUsage records'))

    def _reset_sequence(self):
        """Reset the primary key sequence for backend_resourceusage after bulk insert."""
        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT setval(pg_get_serial_sequence('backend_resourceusage', 'id'), "
                "COALESCE(MAX(id), 1)) FROM backend_resourceusage;"
            )
        self.stdout.write('Reset backend_resourceusage primary key sequence')
