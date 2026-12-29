#!/usr/bin/env bash
# Makes a fresh load-test database on a PostgreSQL server you name. Replaces any
# earlier one of the same name. Usage: prepare.sh postgres://user@host:port [name]
set -euo pipefail
cd "$(dirname "$0")/../.."
name="${2:-oustians_load}"
[[ "$name" == *load* ]] || { echo 'The name must contain "load".'; exit 1; }
[[ "$1" != *neon.tech* ]] || { echo 'Not on Neon: use a separate PostgreSQL server.'; exit 1; }
psql "$1/postgres" -qc "drop database if exists $name" -c "create database $name"
psql "$1/$name" -v ON_ERROR_STOP=1 -q <<'SQL'
create schema neon_auth;
create table neon_auth."user" (id uuid primary key, name text, email text not null, "emailVerified" boolean not null, "createdAt" timestamptz default now());
SQL
for f in drizzle/0*.sql; do psql "$1/$name" -v ON_ERROR_STOP=1 -q1f "$f" >/dev/null; done
psql "$1/$name" -qf scripts/load/seed.sql
