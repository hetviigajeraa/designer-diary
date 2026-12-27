#!/usr/bin/env bash
# Runs all migrations + tests against a throwaway database. Requires a local PostgreSQL and psql.
set -euo pipefail
cd "$(dirname "$0")/.."
DB=dd_test_$$
createdb "$DB"; trap 'dropdb "$DB"' EXIT
for f in tests/00_supabase_shim.sql migrations/*.sql seed.sql tests/10_tests.sql; do
  psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$f" >/dev/null
done
echo "Database tests passed"
