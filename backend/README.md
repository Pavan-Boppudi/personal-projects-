# KBio Backend + Web SDK + Demo (Local Run)

This guide shows how to run the backend, build the web SDK, and start the demo app.

## 1) Run the backend (port 8000)

```bash
cd /Users/sri/Documents/Kreesalis/kbio-v2/backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

Start the server with **uvicorn** (recommended):

```bash
uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
```

Alternative (no auto-reload):

```bash
python -m backend.main
```

The API will be available at `https://kp-bio-demo.kreesalis.com`.

## 2) Build the web SDK

```bash
cd /Users/sri/Documents/Kreesalis/kbio-v2/sdk-js
npm install
npm run build
```

## 3) Run the demo (Next.js, port 3000)

```bash
cd /Users/sri/Documents/Kreesalis/kbio-v2/demo-nextjs
npm install
npm run dev
```

The app runs at `https://kp-bio-demo.kreesalis.com` and sends events to the backend.

## Optional environment overrides (demo)

Set these in your shell before `npm run dev`:

- `KBIO_ENV_MODE` (`local` or `global`, default `global`)
- `NEXT_PUBLIC_KBIO_API_BASE_URL` (default `https://kp-bio-demo.kreesalis.com`)
- `NEXT_PUBLIC_KBIO_ORG_CODE` (default `11111111-1111-1111-1111-111111111111`)
- `NEXT_PUBLIC_KBIO_WORKSPACE_CODE` (default `22222222-2222-2222-2222-222222222222`)

## Tamper detection (edited-photo)

Tamper detection runs classical forensics by default and can optionally call pretrained
localization models (TruFor/MVSS/CAT-Net) via HTTP.

Environment variables:

- `TAMPER_DETECT_ENABLED` (default `true`)
- `TAMPER_TRUFOR_ENDPOINT`, `TAMPER_MVSS_ENDPOINT`, `TAMPER_CATNET_ENDPOINT`
- `TAMPER_MODEL_TIMEOUT_SECONDS` (default `6.0`)
- `TAMPER_TTA_ENABLED` (default `true`)
- `TAMPER_TTA_JPEG_QUALITIES` (default `95,85,70`)

Expected HTTP response shape from model services (JSON):

```json
{
  "score": 0.0,
  "heatmap_png_base64": "base64...",
  "mask_png_base64": "base64...",
  "reliability_png_base64": "base64..."
}
```
