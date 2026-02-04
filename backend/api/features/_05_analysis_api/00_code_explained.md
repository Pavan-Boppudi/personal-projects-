# backend/api/features/_05_analysis_api/

Image intake + analysis lifecycle API (`/v1/analyses`).

Supports:
- multipart upload (`image` field) + optional `context` JSON
- JSON URL ingestion (`image_url`) + optional `context`
- async execution (in-process queue) + polling (`GET /v1/analyses/{analysis_id}`)

This is a dev baseline; replace the in-process queue/store with production services later.

