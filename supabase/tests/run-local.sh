#!/bin/sh
# Applies supabase/migrations to a throwaway local Postgres and runs the RLS proof.
# Never touches an existing database: everything lives in a mktemp dir on a
# private port with a unix socket inside that dir.
set -eu

HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$HERE/../.." && pwd)

find_bin() {
  if command -v initdb >/dev/null 2>&1 && command -v pg_ctl >/dev/null 2>&1 && command -v psql >/dev/null 2>&1; then
    dirname "$(command -v initdb)"; return
  fi
  for v in 17 16 15; do
    for base in /opt/homebrew/opt /usr/local/opt; do
      d="$base/postgresql@$v/bin"
      if [ -x "$d/initdb" ]; then echo "$d"; return; fi
    done
  done
  echo "Postgres binaries not found (install postgresql@16)" >&2; exit 1
}
BIN=$(find_bin)

TMP=$(mktemp -d "${TMPDIR:-/tmp}/litlabs-pg.XXXXXX")
PORT=${LITLABS_PG_PORT:-54329}
cleanup() {
  "$BIN/pg_ctl" -D "$TMP/data" -m immediate stop >/dev/null 2>&1 || true
  rm -rf "$TMP"
}
trap cleanup EXIT INT TERM

"$BIN/initdb" -D "$TMP/data" -U postgres -A trust --no-sync >/dev/null
"$BIN/pg_ctl" -D "$TMP/data" -l "$TMP/log" -w \
  -o "-p $PORT -k $TMP -c listen_addresses=''" start >/dev/null

PSQL="$BIN/psql -X -q -v ON_ERROR_STOP=1 -h $TMP -p $PORT -U postgres -d postgres"

$PSQL <<'SQL'
create role anon nologin noinherit;
create role authenticated nologin noinherit;
create role service_role nologin noinherit bypassrls;
create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema public, auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
-- Supabase defaults for objects created by the migration owner.
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
SQL

for f in "$ROOT"/supabase/migrations/*.sql; do
  echo "apply $(basename "$f")"
  $PSQL -f "$f"
done

echo "run rls.sql"
$PSQL -f "$HERE/rls.sql"
echo "ALL RLS CHECKS PASSED"
