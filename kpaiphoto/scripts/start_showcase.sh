#!/usr/bin/env bash
set -euo pipefail

export PYTHONPATH="/app/order_scoped"
export DATASETS_ROOT="/app/image_datasets"
export API_BASE_URL="https://kp-bio-demo.kreesalis.com"

# Start backend
uvicorn backend.main:app --host 0.0.0.0 --port 8010 &
backend_pid=$!

cleanup() {
  if kill -0 "$backend_pid" >/dev/null 2>&1; then
    kill "$backend_pid" || true
  fi
}
trap cleanup EXIT INT TERM

# Start frontend (foreground)
cd /app/order_scoped/frontend
npm run start
