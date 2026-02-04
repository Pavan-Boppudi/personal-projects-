from __future__ import annotations


def render_root_templates() -> dict[str, str]:
    """
    Top-level project templates (outside backend/).

    Keep these minimal: they should support containerization and k8s deployment.
    """
    return {
        ".dockerignore": """__pycache__/
*.pyc
.pytest_cache/
.mypy_cache/
.ruff_cache/
.venv/
venv/
dist/
build/
.git/
""",
        "Dockerfile": """# Minimal production Dockerfile for an ASGI FastAPI app.
#
# Best practices:
# - Use a non-root user.
# - Keep image small.
# - Let Kubernetes handle restarts and scaling.

FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

WORKDIR /app

# Install dependencies first for better Docker layer caching.
COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt

# Copy application code.
COPY backend ./backend

# Create a non-root user.
RUN useradd -m appuser
USER appuser

EXPOSE 8000

# Use 1 worker per pod by default; scale via Kubernetes (HPA).
# If you want multi-worker, tune based on CPU/memory and request patterns.
CMD ["python", "-m", "uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000"]
""",
    }

