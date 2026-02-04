# US-1: Submit an image via upload and receive an analysis result

**Feature**: Image Intake and Analysis API
**Feature ID**: analysis-api
**Size**: L
**Phase**: MVP
**Dependencies**: None

## Description

As a platform engineer integrating fraud tooling, I want to upload an image to KaiDetect and get back an `analysis_id` (and optionally an immediate result) so that I can route claims to review, request additional proof, or approve based on risk and evidence.

## Acceptance Criteria

- [ ] Supports `multipart/form-data` upload with `image` binary field.
- [ ] Accepts JPEG/PNG/WebP uploads; rejects unsupported formats with `415` + stable error code.
- [ ] Enforces max upload size (bytes) and max image dimensions/pixels (DoS protection).
- [ ] Handles corrupt/truncated inputs deterministically (safe failure, stable error code).
- [ ] Validates optional `context` JSON (valid JSON, max size, max field lengths).
- [ ] Returns a tenant-scoped `analysis_id` for every accepted request.
- [ ] Response includes correlation metadata (e.g., `request_id`) without leaking payload.

## Technical Tasks

- [ ] Define request/response contract for multipart upload and shared fields (`analysis_id`, `request_id`). (S)
- [ ] Implement content-type allowlist and file sniffing policy (explicitly documented). (S)
- [ ] Implement streaming upload handling with strict byte limits (no unbounded buffering). (M)
- [ ] Implement safe decode with guardrails (max pixels, max frames, decompression bomb protection). (M)
- [ ] Implement EXIF orientation normalization policy (and keep it consistent in `facts`). (S)
- [ ] Validate and normalize `context` with strict size/length limits. (S)
- [ ] Persist input reference per retention policy (or store only hash/ref when not retaining). (S)
- [ ] Enqueue analysis job or execute sync path depending on configuration. (S)
- [ ] Emit structured logs and metrics (no raw image/context payloads). (S)
- [ ] Add unit tests for validation and safe decode guards. (S)
- [ ] Add integration tests for upload and error mapping. (M)

## Test Cases

These are the story-level tests. For exhaustive coverage, also see `test-matrix.md` (sections A, C, G, H).

### Happy Path

- **TC-001**: Upload valid JPEG via multipart returns `202/200` with `analysis_id`.
- **TC-002**: Upload valid PNG via multipart returns `analysis_id`.
- **TC-003**: Upload valid WebP via multipart returns `analysis_id`.
- **TC-004**: Upload with valid `context` JSON is accepted and stored/propagated per policy.
- **TC-005**: Response includes `request_id` (or equivalent correlation id).
- **TC-006**: Same input + same versions produces deterministic output (excluding timestamps/ids).

### Error Cases

- **TC-007**: Unsupported type (HEIC/TIFF) returns `415` with stable error code.
- **TC-008**: Empty file returns `400` with stable error code.
- **TC-009**: Corrupt/truncated image returns `400` with stable error code.
- **TC-010**: Invalid `context` JSON returns `400` with stable error code.
- **TC-011**: Oversize upload returns `413` with stable error code.
- **TC-012**: Over-dimension image returns `400` with stable error code.
- **TC-013**: Declared MIME mismatches actual bytes handled per documented policy.
- **TC-014**: Internal decode error path never leaks stack traces or file paths.

### Edge Cases

- **TC-015**: EXIF orientation handled consistently in `facts.width/height` per policy.
- **TC-016**: Animated/multi-frame inputs handled deterministically per policy (reject or select frame).
- **TC-017**: Decompression bomb attempt is detected and rejected safely.
- **TC-018**: Very large `context` is rejected with correct error code.
- **TC-019**: Concurrent uploads do not create request handler memory growth (stress).
- **TC-020**: Retries without idempotency key create distinct `analysis_id` values (documented).

### Non-Functional

- **TC-021**: p95 latency for `POST` remains within budget under concurrency (async enqueue path).
- **TC-022**: Logs include correlation IDs and exclude raw payloads.
- **TC-023**: Metrics include tenant-safe tags and do not include PII.

### Security / Abuse

- **TC-024**: Tenant scoping prevents cross-tenant resource access via returned identifiers.
- **TC-025**: Rate limiting returns `429` with retry guidance (no leakage).

## Implementation Notes

- Treat safe decode and input limits as security features (DoS prevention).
- Be explicit about “sniff vs trust header” policy and keep it consistent across upload + URL ingestion.

## Related Stories

- Blocks: US-2, US-3, US-4, US-5, US-6, US-7
- Blocked By: None
- Related: `features/privacy-retention-and-audit-controls.md`
