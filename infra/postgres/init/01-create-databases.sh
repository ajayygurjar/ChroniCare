#!/bin/sh
# Runs once, the first time the Postgres container starts on an empty data volume.
# (To re-run it: docker compose -f infra/docker-compose.yml down -v)
#
# The API gets its own login role and databases instead of using the superuser:
#   core_db       owned by core_api   (development data)
#   core_db_test  owned by core_api   (automated tests only)
set -eu

# CREATEDB lets Prisma create its temporary "shadow database" for `prisma migrate dev`.
# That is a local-development convenience; a production role should not have it.
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres \
     -v pw="$CORE_DB_PASSWORD" <<'SQL'
CREATE ROLE core_api LOGIN PASSWORD :'pw' CREATEDB;
CREATE DATABASE core_db OWNER core_api;
REVOKE ALL ON DATABASE core_db FROM PUBLIC;

-- Automated tests must never touch development data.
CREATE DATABASE core_db_test OWNER core_api;
REVOKE ALL ON DATABASE core_db_test FROM PUBLIC;
SQL
