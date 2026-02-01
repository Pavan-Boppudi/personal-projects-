#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"

BACKEND_DIR="$ROOT_DIR/apps/python-backend"
BACKEND_VENV="$BACKEND_DIR/.venv/bin/python"

if [[ ! -x "$BACKEND_VENV" ]]; then
  echo "Python backend venv not found. Create it first:"
  echo "  cd $BACKEND_DIR && python -m venv .venv && source .venv/bin/activate && pip install -r requirements.txt"
  exit 1
fi

export KBIO_DB_PATH="${KBIO_DB_PATH:-/tmp/kbio_e2e.sqlite}"
export KBIO_ALLOWED_ORIGINS="${KBIO_ALLOWED_ORIGINS:-http://127.0.0.1:3000}"

export NEXT_PUBLIC_KBIO_ENDPOINT="${NEXT_PUBLIC_KBIO_ENDPOINT:-http://127.0.0.1:8000/telemetry}"
export NEXT_PUBLIC_KBIO_STREAM="${NEXT_PUBLIC_KBIO_STREAM:-http://127.0.0.1:8000/stream}"

rm -f "$KBIO_DB_PATH" || true

(
  cd "$BACKEND_DIR"
  "$BACKEND_VENV" -m uvicorn kbio_backend.main:app --host 127.0.0.1 --port 8000 --log-level warning
) &
BACKEND_PID="$!"

cleanup() {
  kill "$BACKEND_PID" >/dev/null 2>&1 || true
}
trap cleanup EXIT

cd "$ROOT_DIR"
npm -w @kbio/web-sdk run build
npm -w @kbio/sample-nextjs run dev -- -p 3000 --hostname 127.0.0.1
