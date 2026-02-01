#!/usr/bin/env bash
set -euo pipefail

# Simple helper to run the FastAPI backend with minimal setup.
# - Creates .venv if missing and installs requirements
# - Sets sensible defaults for DB path and CORS
# - Runs uvicorn with reload for local dev

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
VENV_PATH="$ROOT_DIR/.venv"

if [ ! -d "$VENV_PATH" ]; then
  echo "[kbio-backend] Creating virtualenv at $VENV_PATH"
  python -m venv "$VENV_PATH"
  "$VENV_PATH/bin/pip" install --upgrade pip
  "$VENV_PATH/bin/pip" install -r "$ROOT_DIR/requirements.txt"
fi

export KBIO_DB_PATH="${KBIO_DB_PATH:-$ROOT_DIR/kbio.sqlite}"
export KBIO_ALLOWED_ORIGINS="${KBIO_ALLOWED_ORIGINS:-http://localhost:3000}"
export KBIO_PORT="${KBIO_PORT:-8000}"

echo "[kbio-backend] DB=$KBIO_DB_PATH" 1>&2
echo "[kbio-backend] CORS=$KBIO_ALLOWED_ORIGINS" 1>&2
echo "[kbio-backend] Port=$KBIO_PORT" 1>&2

exec "$VENV_PATH/bin/uvicorn" kbio_backend.main:app --reload --port "$KBIO_PORT"
