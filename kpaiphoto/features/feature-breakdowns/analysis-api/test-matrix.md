# Test Matrix: Image Intake and Analysis API

This file is an exhaustive test matrix intended to complement the per-user-story test cases in `us-*.md`.

## Conventions

- References like `POST /v1/analyses` and `GET /v1/analyses/{analysis_id}` are illustrative; align with final API design.
- “Deterministic” means same input + same versions/configs → same output (modulo timestamps and request IDs).
- Error codes shown are examples; keep them stable and documented once chosen.

## A. Upload Intake (multipart)

- **TM-A01**: Accept valid JPEG upload; returns `analysis_id`.
- **TM-A02**: Accept valid PNG upload; returns `analysis_id`.
- **TM-A03**: Accept valid WebP upload; returns `analysis_id`.
- **TM-A04**: Reject HEIC upload with `415` + `UNSUPPORTED_MEDIA_TYPE`.
- **TM-A05**: Reject TIFF upload with `415` + `UNSUPPORTED_MEDIA_TYPE`.
- **TM-A06**: Reject empty file with `400` + `EMPTY_IMAGE`.
- **TM-A07**: Reject corrupt JPEG (decode fails) with `400` + `IMAGE_DECODE_FAILED`.
- **TM-A08**: Reject truncated PNG with `400` + `IMAGE_DECODE_FAILED`.
- **TM-A09**: Reject payload over max bytes with `413` + `PAYLOAD_TOO_LARGE`.
- **TM-A10**: Enforce max pixel count (e.g., 100MP) with `400` + `IMAGE_TOO_LARGE_DIMENSIONS`.
- **TM-A11**: Detect MIME mismatch (declared `image/jpeg` but content is PNG) and either (a) accept via sniffing, or (b) reject with `415` (choose one policy and test it).
- **TM-A12**: Handle EXIF orientation correctly; `facts.width/height` reflect normalized orientation or raw (choose policy and test it).
- **TM-A13**: Handle ICC color profile; ensure pipeline does not crash or mis-parse.
- **TM-A14**: Reject/handle animated WebP (if unsupported) with stable error code (or accept first frame per spec).
- **TM-A15**: Reject multi-frame formats (if unsupported) deterministically (or define frame selection rules).
- **TM-A16**: Protect against decompression bombs (tiny file → huge image) with deterministic rejection.
- **TM-A17**: Validate `context` field is JSON and within max size; reject invalid JSON with `400` + `INVALID_CONTEXT_JSON`.
- **TM-A18**: Validate `context` field length limits and character sets; reject overflow with `400` + `CONTEXT_TOO_LARGE`.
- **TM-A19**: Ensure request ID propagation (header → response + logs) without leaking payload.
- **TM-A20**: Upload path streams input (no unbounded buffering) and respects server timeouts.

## B. URL Ingestion (SSRF and abuse resistance)

- **TM-B01**: Accept HTTPS URL on allowlist; fetch succeeds; returns `analysis_id`.
- **TM-B02**: Reject non-HTTPS URL by default with `400` + `INVALID_URL_SCHEME`.
- **TM-B03**: Reject private IP target (e.g., `127.0.0.1`, `10.0.0.0/8`) with `403` + `URL_BLOCKED`.
- **TM-B04**: Reject link-local IP (e.g., `169.254.169.254`) with `403` + `URL_BLOCKED`.
- **TM-B05**: Reject `localhost` and `.local` targets with `403` + `URL_BLOCKED`.
- **TM-B06**: Reject URL with userinfo (`https://user:pass@host/...`) unless explicitly allowed.
- **TM-B07**: Reject URL with excessive redirects beyond limit with `400` + `TOO_MANY_REDIRECTS`.
- **TM-B08**: Redirect to disallowed host is blocked (even if initial host allowed).
- **TM-B09**: Enforce DNS re-resolution / anti-DNS-rebinding policy; ensure final resolved IP is still allowed.
- **TM-B10**: Enforce max download bytes; stop early and return `413` + `REMOTE_PAYLOAD_TOO_LARGE`.
- **TM-B11**: Enforce max download time; timeout returns `504/400` + `URL_FETCH_TIMEOUT` (choose mapping and test).
- **TM-B12**: Validate content-type is an allowed image type; reject `text/html` with `415`.
- **TM-B13**: Handle missing `Content-Length`; still enforce max via streaming cutoff.
- **TM-B14**: Handle gzipped transfer encoding safely; enforce post-decompression max bytes.
- **TM-B15**: Handle 404/410 upstream returns `400` + `URL_FETCH_NOT_FOUND`.
- **TM-B16**: Handle 401/403 upstream returns `400` + `URL_FETCH_FORBIDDEN` (do not echo upstream body).
- **TM-B17**: Handle TLS errors deterministically with `400` + `URL_TLS_ERROR`.
- **TM-B18**: Ensure customer allowlist config changes take effect without redeploy (if supported).
- **TM-B19**: Ensure URL ingestion never leaks internal resolver details in error messages.
- **TM-B20**: Ensure request metadata does not include full URL if it contains secrets; log redaction verified.

## C. Authn/Authz and Tenant Scoping

- **TM-C01**: Missing API key returns `401`.
- **TM-C02**: Invalid API key returns `401`.
- **TM-C03**: Valid key but insufficient scope returns `403`.
- **TM-C04**: Cross-tenant `analysis_id` lookup returns `404` (or `403`); choose one and test consistently.
- **TM-C05**: Rate limit enforced per tenant; returns `429` with retry hint.
- **TM-C06**: Rate limit does not leak whether a resource exists cross-tenant.
- **TM-C07**: All logs and metrics tags include tenant ID but exclude PII and raw payloads.
- **TM-C08**: Ensure request IDs and correlation IDs are unique and traceable.

## D. Async Lifecycle (queue + workers)

- **TM-D01**: `POST` returns `202` + `analysis_id` when async mode enabled.
- **TM-D02**: `GET` immediately after `POST` returns `status=queued`.
- **TM-D03**: `status` transitions `queued → running → completed` are monotonic and timestamped.
- **TM-D04**: Failure transitions set `status=failed` with stable `error_code`.
- **TM-D05**: Worker crash mid-run results in eventual retry and consistent final state.
- **TM-D06**: Queue backlog: `POST` remains low-latency; optional “estimated delay” behaves correctly if present.
- **TM-D07**: At-least-once execution does not create duplicate result records.
- **TM-D08**: Idempotency key on `POST` returns same `analysis_id` for same tenant/key within window.
- **TM-D09**: Idempotency key collision across tenants does not cross-contaminate.
- **TM-D10**: Polling with unknown `analysis_id` returns `404`.
- **TM-D11**: Polling rate limit does not block job completion; returns `429` deterministically.
- **TM-D12**: Result retrieval remains available for retention window and behaves as configured after expiry.

## E. Sync Path (low-latency option)

- **TM-E01**: Sync mode returns `200` with full result under latency budget.
- **TM-E02**: Sync mode times out and returns `202` + `analysis_id` fallback (or `503`) per policy; test chosen behavior.
- **TM-E03**: Sync mode uses same pipeline stages as async for determinism and parity.
- **TM-E04**: Sync mode does not exceed server resource constraints under concurrency.

## F. Result Contract (facts vs inferences)

- **TM-F01**: `facts` includes `format`, `width`, `height`, decode status as configured.
- **TM-F02**: `decision` includes `label`, `risk_score`, `confidence`, `recommended_action`.
- **TM-F03**: `probabilities` sums to 1.0 (if guaranteed) or includes caveat; choose invariant and test.
- **TM-F04**: `evidence_grade` present and consistent with reliability policy.
- **TM-F05**: Optional sections (`provenance`, `replay_detection`, `localization`, `fields`) are absent or present with documented defaults.
- **TM-F06**: Version fields (`model_version`, `rule_library_version`, `decision_version`, `config_version`) always present for completed results.
- **TM-F07**: Backward compatibility: adding a new optional field does not break clients.
- **TM-F08**: Determinism: repeated runs with identical versions produce identical output (except timestamps/request IDs).
- **TM-F09**: `timing_ms` fields are present/absent per policy and do not leak internals.

## G. Error Mapping and Safety

- **TM-G01**: Invalid JSON body returns `400` + `INVALID_JSON`.
- **TM-G02**: Unsupported media type returns `415` + `UNSUPPORTED_MEDIA_TYPE`.
- **TM-G03**: Payload too large returns `413` + `PAYLOAD_TOO_LARGE`.
- **TM-G04**: Rate limited returns `429` + `RATE_LIMITED`.
- **TM-G05**: Internal failure returns `500` + `INTERNAL_ERROR` without stack traces.
- **TM-G06**: Downstream dependency outage returns `503` + `DEPENDENCY_UNAVAILABLE` and safe retry guidance.
- **TM-G07**: Error messages are customer-safe and never include secrets, file paths, or internal hostnames.
- **TM-G08**: Error codes are stable across releases (no silent renames).

## H. Edge Cases / Boundary Conditions

- **TM-H01**: Very small image (< min dims) returns `label=insufficient_evidence` OR `400` + `IMAGE_TOO_SMALL` per configured policy.
- **TM-H02**: Heavily recompressed / screenshot-laundered input returns reduced confidence and explicit caveat.
- **TM-H03**: Extremely noisy image returns `insufficient_evidence` behavior consistent with policy.
- **TM-H04**: Duplicate submissions (same bytes) can be detected/deduped if configured; otherwise treated independently (choose and test).
- **TM-H05**: Concurrent `GET` requests for the same `analysis_id` do not race or partially serialize response data.

