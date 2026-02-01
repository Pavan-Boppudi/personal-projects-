# `@kbio/sample-nextjs`

Next.js playground for exercising `@kbio/web-sdk` and viewing received payloads in real time via SSE.

## Run

From `js-sdk/`:

```bash
npm install
npm run dev
```

This builds the SDK, starts the FastAPI backend on `http://localhost:8000`, runs Next.js on `http://localhost:3000`, and opens your browser once the web server is live.

Optional config: copy `.env.example` to `.env.local`.

To use the Python backend (`js-sdk/apps/python-backend`) instead of the built-in Next.js API routes:

```bash
NEXT_PUBLIC_KBIO_ENDPOINT=http://localhost:8000/telemetry
NEXT_PUBLIC_KBIO_STREAM=http://localhost:8000/stream
```
