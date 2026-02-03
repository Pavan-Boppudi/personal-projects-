#!/usr/bin/env bash
set -euo pipefail

if [ -f /app/.env ]; then
  set -a
  # Disable nounset while sourcing .env to avoid unbound errors on $ in secrets.
  set +u
  # shellcheck disable=SC1091
  . /app/.env
  set -u
  set +a
fi

BACKEND_HOST="${API_HOST:-0.0.0.0}"
BACKEND_PORT="${API_PORT:-8080}"
FRONTEND_PORT="${PORT:-3000}"

escape_js() {
  printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g'
}

ENV_JS_PATH="/app/demo-nextjs/public/env.js"
mkdir -p "$(dirname "${ENV_JS_PATH}")"
{
  echo "window.__KBIO_ENV = window.__KBIO_ENV || {};"
  if [ -n "${NEXT_PUBLIC_KBIO_API_BASE_URL:-}" ]; then
    echo "window.__KBIO_ENV.apiBaseUrl = \"$(escape_js "${NEXT_PUBLIC_KBIO_API_BASE_URL}")\";"
  fi
  if [ -n "${NEXT_PUBLIC_KBIO_ORG_CODE:-}" ]; then
    echo "window.__KBIO_ENV.orgCode = \"$(escape_js "${NEXT_PUBLIC_KBIO_ORG_CODE}")\";"
  fi
  if [ -n "${NEXT_PUBLIC_KBIO_WORKSPACE_CODE:-}" ]; then
    echo "window.__KBIO_ENV.workspaceCode = \"$(escape_js "${NEXT_PUBLIC_KBIO_WORKSPACE_CODE}")\";"
  fi
  if [ -n "${NEXT_PUBLIC_KBIO_ORG_ID:-}" ]; then
    echo "window.__KBIO_ENV.orgId = \"$(escape_js "${NEXT_PUBLIC_KBIO_ORG_ID}")\";"
  fi
  if [ -n "${NEXT_PUBLIC_KBIO_WORKSPACE_ID:-}" ]; then
    echo "window.__KBIO_ENV.workspaceId = \"$(escape_js "${NEXT_PUBLIC_KBIO_WORKSPACE_ID}")\";"
  fi
} > "${ENV_JS_PATH}"

python -m uvicorn backend.main:app --host "${BACKEND_HOST}" --port "${BACKEND_PORT}" --proxy-headers &
BACKEND_PID=$!

cd /app/demo-nextjs
./node_modules/.bin/next start -p "${FRONTEND_PORT}" &
FRONTEND_PID=$!

term_handler() {
  kill -TERM "${BACKEND_PID}" "${FRONTEND_PID}" 2>/dev/null || true
  wait "${BACKEND_PID}" "${FRONTEND_PID}" 2>/dev/null || true
}

trap term_handler SIGINT SIGTERM

wait -n "${BACKEND_PID}" "${FRONTEND_PID}"
term_handler
