# kbio Python backend (SQLite)

Simple FastAPI service that accepts kbio SDK payloads and stores them in SQLite tables:

- `sessions` (per `identity.session_id`)
- `pulses` (per payload / `identity.session_pulse`)

## Prereqs

- Python 3.10+ (recommended 3.11+)

## Setup

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

## Run

```bash
KBIO_DB_PATH=./kbio.sqlite \
KBIO_ALLOWED_ORIGINS=http://localhost:3000 \
uvicorn kbio_backend.main:app --reload --port 8000
```

Endpoints:

- `POST /telemetry` (SDK endpoint)
- `GET /stream` (SSE stream of received payloads + assessments)
- `GET /sessions` / `GET /sessions/{session_id}`
- `GET /healthz`

## Tests

```bash
pytest -q
```

## Point the Next.js sample app to this backend

In `js-sdk/apps/sample-nextjs/.env.local`:

```bash
NEXT_PUBLIC_KBIO_ENDPOINT=http://localhost:8000/telemetry
NEXT_PUBLIC_KBIO_STREAM=http://localhost:8000/stream
```

Then run the sample app from `js-sdk/`:

```bash
npm run dev
```
