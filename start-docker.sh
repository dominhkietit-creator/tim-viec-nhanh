#!/bin/sh
set -eu
cd "$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
rebuild=
allow_ai_change=0
if [ "${1:-}" = "--help" ]; then
  printf '%s\n' 'Usage: ./start-docker.sh [--rebuild service|all [--allow-ai-change]]'
  printf '%s\n' 'Normal startup reuses images and only builds missing or explicitly confirmed stale non-AI services.'
  exit 0
fi
if [ "$#" -gt 0 ]; then
  if [ "$1" != "--rebuild" ] || [ "$#" -lt 2 ] || [ "$#" -gt 3 ]; then
    echo "Usage: ./start-docker.sh [--rebuild service|all [--allow-ai-change]]" >&2
    exit 2
  fi
  rebuild=$2
  if [ "${3:-}" = "--allow-ai-change" ]; then allow_ai_change=1; fi
  if [ "$#" -eq 3 ] && [ "$allow_ai_change" -ne 1 ]; then
    echo "Unexpected argument: $3" >&2
    exit 2
  fi
fi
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
unset MYSQL_PASSWORD MYSQL_ROOT_PASSWORD INTERNAL_API_TOKEN JWT_SECRET PAYMENT_SANDBOX_SECRET
unset ADMIN_PASSWORD DEMO_SEED_PASSWORD ADMIN_EMAIL SUBSCRIPTION_PROFILES FRONTEND_PORT SITE_URL
unset AI_MODE AI_DAILY_REQUEST_LIMIT BACKEND_MEMORY_LIMIT MYSQL_MEMORY_LIMIT FRONTEND_MEMORY_LIMIT
unset GEMINI_MODEL GEMINI_API_KEY MAIL_HOST MAIL_PORT MAIL_USERNAME MAIL_PASSWORD MAIL_FROM
unset MAIL_SMTP_AUTH MAIL_STARTTLS
services='frontend auth-user-service cv-service job-recruitment-service ai-service subscription-service'
case " $services " in
  *" $rebuild "*) ;;
  *) if [ -n "$rebuild" ] && [ "$rebuild" != all ]; then
       echo "Unknown service: $rebuild" >&2
       exit 2
     fi ;;
esac
if [ "$rebuild" = ai-service ] || [ "$rebuild" = all ]; then
  if [ "$allow_ai_change" -ne 1 ]; then
    echo "AI rebuild requires owner approval and --allow-ai-change." >&2
    exit 2
  fi
fi

docker compose --env-file .env config --quiet
if [ -n "$rebuild" ]; then
  if [ "$rebuild" = all ]; then
    # shellcheck disable=SC2086
    docker compose --env-file .env build $services
    docker compose --env-file .env up -d --wait --wait-timeout 600
  else
    docker compose --env-file .env build "$rebuild"
    docker compose --env-file .env up -d --no-deps --wait --wait-timeout 600 "$rebuild"
  fi
else
  missing=
  stale=
  ai_stale=0
  for service in $services; do
    case "$service" in
      frontend) image=tim-viec-nhanh/frontend:local; paths='frontend' ;;
      auth-user-service|cv-service)
        image="tim-viec-nhanh/$service:local"
        paths="backend/$service/pom.xml backend/$service/src/main backend/pom.xml backend/Dockerfile"
        ;;
      *)
        image="tim-viec-nhanh/$service:local"
        paths="backend/$service/pom.xml backend/$service/src/main"
        ;;
    esac
    created=$(docker image inspect --format '{{.Created}}' "$image" 2>/dev/null || true)
    if [ -z "$created" ]; then
      missing="$missing $service"
      continue
    fi
    created_epoch=$(date -d "$created" +%s 2>/dev/null || echo 0)
    latest_epoch=0
    for path in $paths; do
      [ -e "$path" ] || continue
      path_latest=$(find "$path" \
        -type d \( -name .git -o -name target -o -name node_modules -o -name .next -o -name out -o -name build -o -name docs -o -name storage -o -name uploads \) -prune -o \
        -type f ! -name '*.md' ! -name '*.log' ! -name '*.zip' ! -name '.env*' -printf '%T@\n' 2>/dev/null | sort -nr | head -n 1)
      path_epoch=${path_latest%%.*}
      [ -n "$path_epoch" ] && [ "$path_epoch" -gt "$latest_epoch" ] && latest_epoch=$path_epoch
    done
    if [ "$latest_epoch" -gt "$((created_epoch + 2))" ]; then
      if [ "$service" = ai-service ]; then ai_stale=1; else stale="$stale $service"; fi
    fi
  done
  if [ "$ai_stale" -eq 1 ]; then
    echo "AI source is newer than its image. No containers were started; obtain approval before rebuilding ai-service." >&2
    exit 1
  fi
  if [ -n "$missing" ]; then
    echo "Building missing images only:$missing"
    # shellcheck disable=SC2086
    docker compose --env-file .env build $missing
  fi
  if [ -n "$stale" ]; then
    echo "Newer source detected for:$stale"
    if [ ! -t 0 ]; then
      echo "Interactive rebuild confirmation is required; use --rebuild <service>." >&2
      exit 1
    fi
    printf 'Rebuild only these services before starting? [Y/n] '
    read -r answer
    case "$answer" in
      n|N|no|NO) echo "Startup cancelled."; exit 1 ;;
    esac
    # shellcheck disable=SC2086
    docker compose --env-file .env build $stale
  fi
  docker compose --env-file .env up -d --wait --wait-timeout 600
fi
docker compose --env-file .env ps
port=$(sed -n 's/^[[:space:]]*FRONTEND_PORT[[:space:]]*=[[:space:]]*["'\'']\{0,1\}\([0-9][0-9]*\).*/\1/p' .env | tail -n 1)
printf '\nOpen http://localhost:%s (or FRONTEND_PORT from .env).\n' "${port:-3000}"
