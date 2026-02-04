# API Best Practices Checklist (FastAPI-oriented)

Use this checklist when designing or reviewing APIs created with this skill.

## Routing and versioning

- Use a versioned prefix (`/v1`) and keep v1 routes stable.
- Keep router composition in a dedicated layer (e.g. `backend/api/api/`).
- Keep features modular: one folder per feature, one router per feature.

## Rate limiting

- Apply rate limiting as a cross-cutting concern (router-level dependency or middleware).
- Use a **process-local** limiter only for prototypes.
- For production:
  - Rate limit by *API key* or *user ID* (not just IP).
  - Use Redis (or equivalent) so limits apply across processes/containers.
  - Consider different limits per route class (auth vs. read vs. write).

## Input/output contracts

- Prefer explicit request/response models (Pydantic) for anything non-trivial.
- Return machine-readable error payloads with stable `code` values.
- Keep responses backwards compatible (add fields; don’t rename/remove).

## Errors

- Handle expected errors explicitly (404/409/422) with clean messages and stable codes.
- Add a catch-all 500 handler that returns a generic message (don’t leak internals).

## Observability

- Emit a request ID (`x-request-id`) and propagate it through logs.
- Log structured fields: method, path, duration, request_id.
- Add health endpoints:
  - `/v1/health` for liveness
  - `/v1/ready` for readiness (DB, downstream deps)
- Expose metrics:
  - `/metrics` for Prometheus scraping
  - keep metrics lightweight and consider protecting it (network policy/auth)

## Kubernetes + Horizontal Pod Autoscaling (HPA)

- **Make the service stateless**:
  - no in-memory session state
  - no reliance on local disk
  - persist shared state in external stores (DB/Redis/object storage)
- **Set requests/limits** on the container (HPA + scheduling depends on this).
- **Use probes**:
  - liveness: fast, no dependency checks
  - readiness: checks dependencies required to serve real traffic
- **Choose a scaling strategy**:
  - CPU-based HPA is a good default
  - for RPS/latency-based scaling, use custom metrics (Prometheus Adapter, etc.)
- **Rate limiting at scale**:
  - per-pod in-memory rate limiting becomes inconsistent with multiple replicas
  - use a shared limiter (Redis) keyed by API key/user id for global behavior

## Security basics

- Validate and sanitize inputs.
- Don’t trust proxy headers (X-Forwarded-For) unless your infra sets them safely.
- Use CORS intentionally (tight allowlists).
- Add auth early for non-public APIs; keep auth logic centralized (dependency/middleware).
