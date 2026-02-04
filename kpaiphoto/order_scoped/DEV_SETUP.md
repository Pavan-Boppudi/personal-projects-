# Local dev setup

This folder contains:
- `backend/`: FastAPI service (image upload + sequential pipeline).
- `frontend/`: Next.js UI (uploads an image and shows the JSON response).

## Backend (FastAPI)

From `order_scoped/`:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
python -m uvicorn backend.main:app --reload --port 8085
```

Open:
- `http://localhost:8085/docs`
- `http://localhost:8085/v1/health`
- `http://localhost:8085/v1/images/process` (POST multipart `file`)
- `http://localhost:8085/v1/analyses` (POST multipart `image` or JSON `{image_url,...}`)
- `http://localhost:8085/v1/analyses/{analysis_id}` (poll)

## Frontend (Next.js)

From `order_scoped/frontend/`:

```bash
cp .env.local.example .env.local
npm install
npm run dev
```

Open:
- `http://localhost:3005`

Notes:
- `frontend` uses Next.js API routes (`/api/analyses/*`) to proxy to `API_BASE_URL` (default: `http://localhost:8085`).
