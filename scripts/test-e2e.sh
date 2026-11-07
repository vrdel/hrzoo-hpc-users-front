#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ "${1:-}" == "--install" ]]; then
  env -u PYTHONPATH poetry sync --with devel --no-root
  npm --prefix hrzoosignup/frontend ci
  npm --prefix hrzoosignup/frontend run test:e2e:install
  exit 0
fi
exec env -u PYTHONPATH poetry run -- npm --prefix hrzoosignup/frontend run test:e2e -- "$@"
