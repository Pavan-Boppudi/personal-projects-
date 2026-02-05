# Monolith Dockerfile: FastAPI backend + Next.js frontend in one container.
FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    NEXT_TELEMETRY_DISABLED=1 \
    NPM_CONFIG_FETCH_RETRIES=5 \
    NPM_CONFIG_FETCH_RETRY_MINTIMEOUT=20000 \
    NPM_CONFIG_FETCH_RETRY_MAXTIMEOUT=120000

# Install system dependencies and Node.js.
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    gnupg \
    build-essential \
    ca-certificates \
    && mkdir -p /etc/apt/keyrings \
    && curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key \
      | gpg --dearmor -o /etc/apt/keyrings/nodesource.gpg \
    && echo "deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_20.x nodistro main" \
      > /etc/apt/sources.list.d/nodesource.list \
    && apt-get update && apt-get install -y --no-install-recommends nodejs \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# --- Backend deps ---
COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt

# --- SDK build (local file dependency for Next.js) ---
COPY sdk-js/package.json sdk-js/package-lock.json* ./sdk-js/
WORKDIR /app/sdk-js
RUN npm ci --ignore-scripts
COPY sdk-js /app/sdk-js
RUN npm run build && npm pack --silent

# --- Frontend deps + build ---
WORKDIR /app
COPY demo-nextjs/package.json demo-nextjs/package-lock.json* ./demo-nextjs/
WORKDIR /app/demo-nextjs
RUN npm ci || npm install

ARG NEXT_PUBLIC_KBIO_API_BASE_URL=https://kp-bio-demo.kreesalis.com
ARG NEXT_PUBLIC_KBIO_ORG_CODE=11111111-1111-1111-1111-111111111111
ARG NEXT_PUBLIC_KBIO_WORKSPACE_CODE=22222222-2222-2222-2222-222222222222
ARG NEXT_PUBLIC_KBIO_ORG_ID=11111111-1111-1111-1111-111111111111
ARG NEXT_PUBLIC_KBIO_WORKSPACE_ID=22222222-2222-2222-2222-222222222222

ENV NEXT_PUBLIC_KBIO_API_BASE_URL=$NEXT_PUBLIC_KBIO_API_BASE_URL \
    NEXT_PUBLIC_KBIO_ORG_CODE=$NEXT_PUBLIC_KBIO_ORG_CODE \
    NEXT_PUBLIC_KBIO_WORKSPACE_CODE=$NEXT_PUBLIC_KBIO_WORKSPACE_CODE \
    NEXT_PUBLIC_KBIO_ORG_ID=$NEXT_PUBLIC_KBIO_ORG_ID \
    NEXT_PUBLIC_KBIO_WORKSPACE_ID=$NEXT_PUBLIC_KBIO_WORKSPACE_ID

COPY demo-nextjs /app/demo-nextjs
RUN rm -f /app/demo-nextjs/.env.local
RUN SDK_TGZ=$(ls /app/sdk-js/*.tgz | head -n 1) && npm install --no-audit --no-fund "$SDK_TGZ"
RUN npm run build

# --- Backend code ---
WORKDIR /app
COPY backend /app/backend
RUN python - <<'PY'
from pathlib import Path

base = Path("/app/backend/domain/models/artifacts")
if base.exists():
    bad = []
    prefix = b"version https://git-lfs.github.com/spec/"
    for p in base.glob("*.joblib"):
        try:
            if p.read_bytes().startswith(prefix):
                bad.append(str(p))
        except FileNotFoundError:
            continue
    if bad:
        raise SystemExit(
            "LFS pointer files detected (run `git lfs pull` before build): "
            + ", ".join(bad)
        )
PY
RUN if [ -f /app/backend/.env ]; then cp /app/backend/.env /app/.env; fi

# --- Runtime setup ---
COPY entrypoint.sh /app/entrypoint.sh
RUN chmod +x /app/entrypoint.sh \
    && useradd -m appuser \
    && chown -R appuser:appuser /app

ENV NODE_ENV=production

USER appuser

EXPOSE 3000 8080

CMD ["./entrypoint.sh"]
