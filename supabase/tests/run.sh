#!/usr/bin/env bash
# Führt Migrationen + Seed gegen eine leere Postgres-16-Datenbank aus und prüft
# die Berechtigungsszenarien. Nutzt einen nachgebauten Auth/Storage-Stub,
# braucht also kein Docker.  Aufruf:  DB_URL=postgres://postgres@localhost:5432/postgres ./supabase/tests/run.sh
set -euo pipefail
cd "$(dirname "$0")/.."
DB_URL=${DB_URL:-postgres://postgres@localhost:5432/postgres}
psql "$DB_URL" -q -c "drop database if exists family_os_test" -c "create database family_os_test"
TEST_URL="${DB_URL%/*}/family_os_test"
psql "$TEST_URL" -q -f tests/supabase_stub.sql
for f in migrations/*.sql seed.sql; do psql "$TEST_URL" -q -v ON_ERROR_STOP=1 -f "$f"; done
OUT=$(psql "$TEST_URL" -q -f tests/rls_scenarios.sql 2>&1 | grep -E "PASS|FAIL")
echo "$OUT"
if echo "$OUT" | grep -q FAIL; then echo "❌ Tests fehlgeschlagen"; exit 1; fi
echo "✅ Alle Berechtigungstests bestanden"
