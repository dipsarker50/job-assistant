#!/bin/sh
# Runs once, when the database is first created.
# Neither role owns tables, so neither can switch off row-level security.
set -eu
psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
  -v auth_password="$AUTH_DB_PASSWORD" -v app_password="$APP_DB_PASSWORD" <<'SQL'
CREATE ROLE portal_auth LOGIN NOSUPERUSER NOBYPASSRLS PASSWORD :'auth_password';
CREATE ROLE portal_app  LOGIN NOSUPERUSER NOBYPASSRLS PASSWORD :'app_password';
REVOKE ALL ON DATABASE portal FROM PUBLIC;
GRANT CONNECT ON DATABASE portal TO portal_auth, portal_app;
GRANT USAGE ON SCHEMA public TO portal_auth, portal_app;
SQL
