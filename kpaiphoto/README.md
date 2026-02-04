# KAI Detect - Local Dev

This repo includes a FastAPI backend and a Next.js frontend under `order_scoped/`.

## Quick start (with logs saved to `logs/`)

Open two terminals and run the backend in one and the frontend in the other. Logs will
stream to your terminal and be saved to `logs/backend.log` and `logs/frontend.log`.

### 1) Create the logs folder (from repo root)

```bash
mkdir -p logs
```

### 2) Backend (FastAPI)

```bash
cd order_scoped

python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt

rm -f ../logs/backend.log
python -m uvicorn backend.main:app --reload --port 8085 2>&1 | tee ../logs/backend.log
```

### 3) Frontend (Next.js)

```bash
cd order_scoped/frontend

cp .env.local.example .env.local
npm install

rm -f ../../logs/frontend.log
npm run dev 2>&1 | tee ../../logs/frontend.log
```

### Open in browser

- Backend docs: `http://localhost:8085/docs`
- Backend health: `http://localhost:8085/v1/health`
- Frontend: `http://localhost:3005`

## Notes

- If you want to append logs instead of overwriting, use `tee -a`.
- Stop either process with `Ctrl+C`.
- Frontend requests are proxied through Next.js API routes to `API_BASE_URL`
  (default: `http://localhost:8085` in `.env.local`).
