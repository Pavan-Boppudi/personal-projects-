# US-2: Submit an image via URL ingestion safely (SSRF/abuse resistant)

**Feature**: Image Intake and Analysis API
**Feature ID**: analysis-api
**Size**: L
**Phase**: MVP
**Dependencies**: US-1

## Description

As a platform engineer integrating fraud tooling, I want to submit an image by URL so that I can avoid uploading binary data directly, while ensuring URL ingestion is resilient and protected against SSRF and abuse.

## Acceptance Criteria

- [ ] URL ingestion supports HTTPS by default and rejects unsupported schemes deterministically.
- [ ] Allowlist/denylist controls exist (tenant-configurable) and are enforced on every request.
- [ ] Redirect handling is bounded and does not permit “redirect-to-private-IP” SSRF.
- [ ] DNS rebinding protections are in place (final resolved IP must remain allowed).
- [ ] Download is streamed with strict max bytes and max timeouts (no unbounded buffering).
- [ ] Content-type + byte sniffing policy is documented and consistently enforced.
- [ ] URL fetch failures return stable error codes with safe remediation hints.
- [ ] Logs/metrics do not leak full URLs when URLs may contain secrets (redaction verified).

## Technical Tasks

- [ ] Define JSON request contract (`image_url` + optional `context`). (S)
- [ ] Implement scheme restrictions (https-only default) and URL parsing validation. (S)
- [ ] Implement allowlist/denylist evaluation for hostnames and/or CIDR ranges. (M)
- [ ] Implement redirect policy (max redirects; validate each hop). (S)
- [ ] Implement DNS resolution policy and anti-rebinding checks. (M)
- [ ] Implement streaming download with max bytes, max duration, and per-tenant config. (M)
- [ ] Implement safe content sniffing and validation before decode. (S)
- [ ] Map URL fetch error classes to stable error codes. (S)
- [ ] Add tests for SSRF defenses (private IPs, link-local, metadata IPs). (M)
- [ ] Add tests for redirect and timeout handling. (S)

## Test Cases

For deeper coverage, see `test-matrix.md` (section B).

### Happy Path

- **TC-001**: HTTPS URL on allowlist fetches and returns `analysis_id`.
- **TC-002**: URL fetch honors tenant allowlist configuration.
- **TC-003**: Redirect to another allowed host succeeds within redirect limit.
- **TC-004**: Missing `Content-Length` still enforces max bytes via streaming cutoff.
- **TC-005**: URL ingestion produces same pipeline behavior as upload path for determinism.
- **TC-006**: `context` is accepted and validated the same way as upload path.

### Error Cases

- **TC-007**: Non-HTTPS URL rejected with stable error code (`INVALID_URL_SCHEME`).
- **TC-008**: Private IP target rejected with stable error code (`URL_BLOCKED`).
- **TC-009**: Link-local / metadata IP rejected with stable error code (`URL_BLOCKED`).
- **TC-010**: Too many redirects rejected with stable error code (`TOO_MANY_REDIRECTS`).
- **TC-011**: Redirect to disallowed host is rejected (even if initial host allowed).
- **TC-012**: Upstream timeout rejected with stable error code (`URL_FETCH_TIMEOUT`).
- **TC-013**: Upstream 404/410 rejected with stable error code (`URL_FETCH_NOT_FOUND`).
- **TC-014**: TLS error rejected with stable error code (`URL_TLS_ERROR`).

### Edge Cases

- **TC-015**: DNS rebinding attempt is blocked (allowed hostname resolves to private IP).
- **TC-016**: Upstream serves HTML/text; rejected with stable error code (`UNSUPPORTED_MEDIA_TYPE`).
- **TC-017**: Upstream serves huge payload; stopped at limit with stable error code (`REMOTE_PAYLOAD_TOO_LARGE`).
- **TC-018**: URL contains querystring secrets; logs are redacted (no secrets in logs).
- **TC-019**: Unicode/IDN hostnames handled per policy (punycode normalization and allowlist match).
- **TC-020**: URL with userinfo (`user:pass@host`) rejected or sanitized per policy.

### Non-Functional

- **TC-021**: URL ingestion does not amplify outbound traffic under retries (bounded retry policy).
- **TC-022**: p95 URL ingestion request time for `POST` remains bounded (early return after enqueue).
- **TC-023**: Metrics include fetch error classes without including hostnames if considered sensitive.

### Security / Abuse

- **TC-024**: SSRF attempts to `localhost` / internal subnets are blocked.
- **TC-025**: Redirect-to-private-IP SSRF attempts are blocked.

## Implementation Notes

- Treat URL ingestion as a high-risk surface area: prefer explicit, conservative allowlist policies.

## Related Stories

- Blocks: US-3, US-4, US-5, US-6, US-7
- Blocked By: US-1
- Related: `features/customer-integrations-and-webhooks.md`
