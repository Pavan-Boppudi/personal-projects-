# KBio Next.js Demo

This README shows how to run the **Python backend** and the **Next.js frontend** with logs written to the repo `logs/` folder **and** visible in your terminal.

## Prereqs

- Python 3.10+
- Node.js + npm

## 1) Create the logs folder

From the repo root:

```bash
cd /Users/sri/Documents/Kreesalis/kbio-v2
mkdir -p logs
```

## 2) Start the backend (terminal 1)

```bash
cd /Users/sri/Documents/Kreesalis/kbio-v2/js-sdk/apps/python-backend

# Optional: clear old log
: > /Users/sri/Documents/Kreesalis/kbio-v2/logs/backend-dev.log

KBIO_DB_PATH=./kbio.sqlite \
KBIO_ALLOWED_ORIGINS=http://localhost:3000 \
KBIO_PORT=8000 \
./scripts/dev_backend.sh 2>&1 | tee -a /Users/sri/Documents/Kreesalis/kbio-v2/logs/backend-dev.log
```

- Logs will appear in the terminal and be saved to `logs/backend-dev.log`.

## 3) Start the frontend (terminal 2)

```bash
cd /Users/sri/Documents/Kreesalis/kbio-v2/js-sdk/apps/nextjs-demo

# Optional: clear old log
: > /Users/sri/Documents/Kreesalis/kbio-v2/logs/frontend-dev.log

# Example env vars (set these to your real values)
export NEXT_PUBLIC_KBIO_APP_ID=app_demo
export NEXT_PUBLIC_KBIO_API_KEY=sk_test_demo
export NEXT_PUBLIC_KBIO_ENDPOINT=http://localhost:8000/telemetry
export NEXT_PUBLIC_KBIO_STREAM=http://localhost:8000/stream
export NEXT_PUBLIC_API_URL=http://localhost:8000

npm install
npm run dev 2>&1 | tee -a /Users/sri/Documents/Kreesalis/kbio-v2/logs/frontend-dev.log
```

- Logs will appear in the terminal and be saved to `logs/frontend-dev.log`.

## Stop

Press **Ctrl+C** in each terminal to stop the backend/frontend.
