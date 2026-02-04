# US-6: Enforce tenant isolation, auth, and rate limits

**Feature**: Image Intake and Analysis API
**Feature ID**: analysis-api
**Size**: M
**Phase**: V2
**Dependencies**: US-1

## Description

As a security and platform stakeholder, I want the Analysis API to enforce tenant isolation and protect itself against abuse so that production usage is safe and compliant.

## Acceptance Criteria

- [ ] Auth is required for all endpoints; missing/invalid credentials return `401`.
- [ ] Tenant-scoped authorization is enforced; cross-tenant `analysis_id` access does not leak existence.
- [ ] Rate limits exist for `POST` and `GET` and return `429` with retry guidance.
- [ ] Request/response logging is redacted and does not include raw images or secret URLs.
- [ ] Input validation prevents injection attacks against downstream stores and logs.
- [ ] Audit-friendly metadata exists (request IDs, actor/tenant identifiers) without exposing sensitive internals.

## Technical Tasks

- [ ] Implement API key auth (or chosen auth) and per-tenant scoping on all routes. (M)
- [ ] Implement authorization behavior for cross-tenant resource access (choose 404 vs 403). (S)
- [ ] Implement rate limiting policies for upload, URL ingestion, and polling. (M)
- [ ] Implement request ID generation/propagation and correlation identifiers. (S)
- [ ] Implement log redaction/scrubbing for URLs and context. (S)
- [ ] Implement security-focused validation (lengths, character sets, structured parsing). (S)
- [ ] Add tests for 401/403/404 semantics and abuse scenarios. (M)

## Test Cases

For deeper coverage, see `test-matrix.md` (section C) and `features/security-abuse-and-adversary-model.md`.

### Happy Path

- **TC-001**: Valid API key can call `POST` and receives `analysis_id`.
- **TC-002**: Valid API key can poll `GET` for its own `analysis_id`.
- **TC-003**: Rate limit thresholds apply per tenant and reset per window.
- **TC-004**: Logs include `request_id` and `analysis_id` but exclude raw payloads.
- **TC-005**: Metrics include tenant-safe tags and do not include PII.
- **TC-006**: Correlation IDs connect request → processing → result retrieval in traces.

### Error Cases

- **TC-007**: Missing credentials returns `401` with stable error code.
- **TC-008**: Invalid credentials returns `401` with stable error code.
- **TC-009**: Insufficient scope returns `403` with stable error code.
- **TC-010**: Cross-tenant `analysis_id` access returns configured behavior without leakage.
- **TC-011**: `POST` rate limit returns `429` with retry hint.
- **TC-012**: `GET` polling rate limit returns `429` with retry hint.
- **TC-013**: Malformed headers do not crash server and return stable error behavior.
- **TC-014**: Abuse patterns (burst traffic) do not bypass rate limiter.

### Edge Cases

- **TC-015**: Cache keys are tenant-scoped (no cross-tenant collisions).
- **TC-016**: Authorization checks are applied consistently across all code paths (sync/async, upload/url).
- **TC-017**: Log redaction removes URL querystrings and userinfo components.
- **TC-018**: Metrics cardinality controls prevent unbounded label growth.
- **TC-019**: Error messages do not leak whether `analysis_id` exists for another tenant.
- **TC-020**: Replay/idempotency keys are tenant-scoped and cannot be used cross-tenant.

### Non-Functional

- **TC-021**: Rate limiting implementation remains performant under high QPS.
- **TC-022**: Auth checks do not dominate latency budget in hot path.
- **TC-023**: Security logging is actionable (blocked SSRF, rate limit hits) without being noisy.

### Security / Abuse

- **TC-024**: Injection attempts via `context` fields do not reach downstream stores unsanitized.
- **TC-025**: URL ingestion blocks SSRF patterns (private IPs, redirects, DNS rebinding).

## Implementation Notes

- Decide and document not-found semantics early; inconsistencies are a common source of tenant-data leakage.

## Related Stories

- Blocks: None
- Blocked By: US-1
- Related: US-2, US-3, US-5
