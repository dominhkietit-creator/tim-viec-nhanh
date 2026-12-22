#!/bin/sh
set -eu
cd "$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
if [ ! -f .env ]; then
  umask 077
  secret() { od -An -N32 -tx1 /dev/urandom | tr -d ' \n'; }
  {
    for key in MYSQL_ROOT_PASSWORD MYSQL_PASSWORD INTERNAL_API_TOKEN JWT_SECRET PAYMENT_SANDBOX_SECRET ADMIN_PASSWORD; do
      printf '%s=%s\n' "$key" "$(secret)"
    done
    printf '%s\n' 'ADMIN_EMAIL=admin@tvn.vn' 'FRONTEND_PORT=3000' 'AI_MODE=RULES' 'AI_DAILY_REQUEST_LIMIT=100'
  } > .env
fi
docker compose up -d --build --wait --wait-timeout 360
docker compose ps
printf '\nOpen http://localhost:3000 (or FRONTEND_PORT from .env).\n'
