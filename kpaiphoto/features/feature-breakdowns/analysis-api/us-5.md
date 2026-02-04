# US-5: Provide stable error codes and safe failure modes

**Feature**: Image Intake and Analysis API
**Feature ID**: analysis-api
**Size**: M
**Phase**: V1
**Dependencies**: US-1

## Description

As a compliance analyst (and platform integrator), I want consistent error handling with stable error codes so that workflows fail safely and predictably, and customers can remediate without ambiguity.

## Acceptance Criteria

- [ ] Every error response includes a stable `error_code` and a customer-safe message.
- [ ] Error codes are documented and treated as an API contract (no silent renames).
- [ ] HTTP status mapping is consistent and documented (400/401/403/404/413/415/429/5xx).
- [ ] Validation errors are precise (which field/constraint) without leaking sensitive internals.
- [ ] Upstream failures (queue/storage/url fetch) map to stable error codes with retry guidance.
- [ ] Errors never include stack traces, internal hostnames, file paths, or raw payloads.
- [ ] Optional: Include `request_id` for support correlation in every error response.

## Technical Tasks

- [ ] Define an error code taxonomy (intake, url_fetch, auth, rate_limit, pipeline, dependency). (S)
- [ ] Implement an error mapper layer that converts exceptions to `{http_status, error_code, message, details?}`. (M)
- [ ] Add lint/CI checks to prevent duplicate error codes or undocumented additions. (M)
- [ ] Add contract tests for each error code and status mapping. (M)
- [ ] Add “no sensitive leak” tests (snapshot error responses and logs). (S)
- [ ] Add docs generation for error codes (if docs tooling exists). (S)

## Test Cases

For deeper coverage, see `test-matrix.md` (section G) and (A/B) for intake-specific errors.

### Happy Path

- **TC-001**: All validation failures return `400` with stable `error_code` and message.
- **TC-002**: Unsupported media type returns `415` with stable `error_code`.
- **TC-003**: Oversize payload returns `413` with stable `error_code`.
- **TC-004**: Rate limit returns `429` with stable `error_code` and retry hint.
- **TC-005**: Dependency outage returns `503` with stable `error_code` and retry hint.
- **TC-006**: Every error response includes `request_id` for correlation (if enabled).

### Error Cases

- **TC-007**: Invalid JSON returns `400` + `INVALID_JSON` (example).
- **TC-008**: Invalid context JSON returns `400` + `INVALID_CONTEXT_JSON` (example).
- **TC-009**: URL fetch timeout returns `400/504` + `URL_FETCH_TIMEOUT` (example; choose mapping).
- **TC-010**: Queue unavailable returns `503` + `QUEUE_UNAVAILABLE` (example).
- **TC-011**: Analysis timeout returns `status=failed` + stable error code in result store.
- **TC-012**: Unknown `analysis_id` returns `404` with stable error code.
- **TC-013**: Auth missing returns `401` (no sensitive message variations).
- **TC-014**: Auth insufficient returns `403` (no sensitive message variations).

### Edge Cases

- **TC-015**: Error response never includes internal hostnames, stack traces, or file paths.
- **TC-016**: Error response never includes raw image bytes or full URL querystrings.
- **TC-017**: Same invalid request yields same error_code regardless of which node handles it.
- **TC-018**: Bulk/parallel failures do not produce “random” error codes (race-safe mapping).
- **TC-019**: Backward compatibility: adding new error code is additive and documented.
- **TC-020**: Error details (if present) are bounded in size and redacted.

### Non-Functional

- **TC-021**: Error mapping does not add significant latency in hot path.
- **TC-022**: Error code metrics are emitted for SRE visibility.
- **TC-023**: Support tooling can search by `request_id` and `analysis_id`.

### Security / Abuse

- **TC-024**: Cross-tenant access attempt returns consistent “not found/forbidden” without leakage.
- **TC-025**: SSRF attempts return stable blocked error codes and do not disclose resolution details.

## Implementation Notes

- Pick a policy for 404 vs 403 for cross-tenant `analysis_id` access and apply consistently across endpoints.

## Related Stories

- Blocks: None
- Blocked By: US-1
- Related: US-2, US-3, US-6, `features/security-abuse-and-adversary-model.md`
