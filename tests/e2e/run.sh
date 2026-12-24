#!/usr/bin/env bash
# Teste de ponta a ponta sem serviços externos. Requer Postgres local e Playwright (Python).
# Uso: DATABASE_URL=postgres://usuario:senha@127.0.0.1:5432/sonora_teste bash tests/e2e/run.sh
# ATENÇÃO: recria os schemas do banco indicado.
set -euo pipefail
cd "$(dirname "$0")/../.."
export DATABASE_URL="${DATABASE_URL:-postgres://postgres:postgres@127.0.0.1:5432/sonora_teste}"
ADMIN_URL="${DATABASE_URL%/*}/postgres"; DB="${DATABASE_URL##*/}"
psql -q "$ADMIN_URL" -c "drop database if exists $DB" -c "create database $DB"
for f in tests/e2e/supabase-stub.sql supabase/migrations/*.sql; do psql -q -v ON_ERROR_STOP=1 "$DATABASE_URL" -f "$f" >/dev/null; done
M=http://127.0.0.1:54400
export NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_teste SUPABASE_SECRET_KEY=sb_secret_teste
export NEXT_PUBLIC_SITE_URL=http://127.0.0.1:3100 MUSICBRAINZ_CONTACT=teste@example.com MUSICBRAINZ_INTERVAL_MS=300
export MUSICBRAINZ_BASE_URL=$M/mb LISTENBRAINZ_BASE_URL=$M/lb LISTENBRAINZ_LABS_BASE_URL=$M/labs WIKIDATA_BASE_URL=$M WIKIDATA_SPARQL_URL=$M/sparql WIKIPEDIA_BASE_URL=$M COMMONS_BASE_URL=$M
export OPENAI_API_KEY=teste OPENAI_BASE_URL=$M/v1 ELEVENLABS_API_KEY=teste ELEVENLABS_BASE_URL=$M
export no_proxy=127.0.0.1,localhost NO_PROXY=127.0.0.1,localhost
npx next build >/dev/null
trap 'pkill -P $$ 2>/dev/null || true' EXIT
node tests/e2e/supabase-emulator.mjs & node tests/e2e/services-mock.mjs & node node_modules/next/dist/bin/next start -p 3100 &
sleep 4
python3 tests/e2e/flow.py
