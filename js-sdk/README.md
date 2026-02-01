# kbio JavaScript SDK workspace

This folder contains:

- `packages/web-sdk`: the `@kbio/web-sdk` TypeScript SDK (browser-first, SSR-safe imports)
- `apps/sample-nextjs`: a Next.js app that exercises the SDK and streams received payloads in real time via SSE
- `apps/python-backend`: optional FastAPI backend that stores payloads into SQLite (`sessions` + `pulses`)

## Prereqs

- Node.js 18+ (recommended 20+)

## Install

From `js-sdk/`:

```bash
npm install
```

## Run the sample app (backend + web, auto-open browser)

```bash
npm run dev
```

What happens:
- Builds `@kbio/web-sdk`
- Starts Python FastAPI backend on `http://localhost:8000` (auto-creates `.venv` + installs deps)
- Starts Next.js app on `http://localhost:3000` with SDK pointed at the backend
- Opens your browser when the web server is ready

## Run the Python backend (optional)

From `js-sdk/apps/python-backend/`:

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
KBIO_DB_PATH=./kbio.sqlite KBIO_ALLOWED_ORIGINS=http://localhost:3000 uvicorn kbio_backend.main:app --reload --port 8000
```

Point the sample app at it using:

- `NEXT_PUBLIC_KBIO_ENDPOINT=http://localhost:8000/telemetry`
- `NEXT_PUBLIC_KBIO_STREAM=http://localhost:8000/stream`

You can override defaults used by `npm run dev`:

- `KBIO_PORT` (default `8000`)
- `KBIO_DB_PATH` (default `./kbio.sqlite` inside backend folder)
- `KBIO_ALLOWED_ORIGINS` (default `http://localhost:3000`)

Assessment endpoint defaults to `http://localhost:8000/v1/assessments` (derived from `endpoint`).

## Useful scripts

```bash
npm run build:sdk
npm run test:sdk
npm run test:e2e
```

## Real-browser automation

- Playwright E2E: `npm run test:e2e`
- Selenium smoke: `cd apps/python-backend && source .venv/bin/activate && python scripts/selenium_smoke.py`
