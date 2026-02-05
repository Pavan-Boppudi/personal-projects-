# KBio SDK Demo (Next.js)

## Run locally

1. Start the backend (port 8000):

```
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python -m backend.main
```

2. Install dependencies and run the demo:

```
cd demo-nextjs
npm install
npm run dev
```

The app runs on https://kp-bio-demo.kreesalis.com and will send events to the backend.

## Environment overrides

- `KBIO_ENV_MODE` (`local` or `global`, default `global`)
- `NEXT_PUBLIC_KBIO_API_BASE_URL` (default `https://kp-bio-demo.kreesalis.com`)
- `NEXT_PUBLIC_KBIO_ORG_CODE` (default `11111111-1111-1111-1111-111111111111`)
- `NEXT_PUBLIC_KBIO_WORKSPACE_CODE` (default `22222222-2222-2222-2222-222222222222`)
