# US-1: Know if this proof image (or a near-duplicate) has been used before

**Feature**: Replay Attack Detection and Image Fingerprinting (Reused Proof)
**Feature ID**: replay-attack-and-image-fingerprinting
**Size**: M
**Phase**: MVP
**Dependencies**: None

## Description

As a fraud analyst, I want to know if this proof image (or a near-duplicate) has been used before so that I can flag organized fraud and reduce repeat losses.

## Acceptance Criteria

- [ ] Matching is tenant-scoped by default.
- [ ] Similarity thresholds are configurable per workflow.
- [ ] Absence of matching does not reduce suspicion for tampering; it is a separate signal.
- [ ] Handles edge case: Attacker adds noise/watermark to evade (degrade gracefully).
- [ ] Errors are surfaced with stable error codes and remediation hints.

## Technical Tasks

- [ ] Implement: Compute fingerprints:. (S)
- [ ] Implement: perceptual hash variants (pHash/aHash/dHash style). (S)
- [ ] Implement: keypoint descriptors (optional, for stronger near-duplicate matching). (S)
- [ ] Implement: Store fingerprints with analysis metadata under tenant retention controls. (S)
- [ ] Implement: Query for matches on ingestion:. (S)
- [ ] Implement: exact match. (S)
- [ ] Implement model invocation wrapper with timeouts, fallbacks, and version reporting. (M)
- [ ] Update API contract and documentation for this capability (additive within version). (S)
- [ ] Define/confirm public and internal contracts (schema/versioning). (XS)
- [ ] Implement deterministic versioning for outputs and important decisions. (S)
- [ ] Add structured logging with correlation IDs (request/analysis/case). (S)
- [ ] Add unit tests for validation and deterministic behavior. (S)
- [ ] Add integration tests for end-to-end behavior and key failure modes. (M)
- [ ] Add/update documentation for operators and integrators (contract, configs, runbooks). (S)

## Test Cases

### Happy Path

- **TC-001**: meets acceptance criterion: Matching is tenant-scoped by default.
- **TC-002**: meets acceptance criterion: Similarity thresholds are configurable per workflow.
- **TC-003**: meets acceptance criterion: Absence of matching does not reduce suspicion for tampering; it is a separate signal.
- **TC-004**: implements core behavior: Compute fingerprints:
- **TC-005**: implements core behavior: perceptual hash variants (pHash/aHash/dHash style)
- **TC-006**: implements core behavior: keypoint descriptors (optional, for stronger near-duplicate matching)

### Error Cases

- **TC-007**: implements core behavior: Store fingerprints with analysis metadata under tenant retention controls.
- **TC-008**: handles edge case safely: Attacker adds noise/watermark to evade
- **TC-009**: returns expected schema/outputs with required version fields
- **TC-010**: is deterministic for the same inputs under pinned versions/config
- **TC-011**: rejects invalid inputs with stable error code and remediation hint
- **TC-012**: applies rate limits and returns 429 with retry guidance
- **TC-013**: supports retries/idempotency without duplicating side effects (where applicable)
- **TC-014**: enforces tenant scoping (no cross-tenant access)

### Edge Cases

- **TC-015**: returns correct auth errors (401 vs 403) per auth state
- **TC-016**: handles missing/optional inputs with documented defaults
- **TC-017**: handles timeouts and dependency failures with safe fallback behavior
- **TC-018**: emits structured logs with correlation IDs and no sensitive payloads
- **TC-019**: emits metrics with safe tags (no PII / secrets)
- **TC-020**: handles concurrency safely (no races, consistent status transitions)

### Non-Functional

- **TC-021**: handles boundary values (large payloads, long strings, extreme numeric values)
- **TC-022**: handles special characters and unicode safely in text fields
- **TC-023**: handles malformed JSON / invalid content types correctly (if applicable)

### Security / Abuse

- **TC-024**: maintains backward compatibility within the versioned contract (additive changes)
- **TC-025**: prevents injection via validation and parameterized queries

## Implementation Notes

- Keep outputs deterministic for the same inputs under the same versions/config.
- Prefer explicit applicability/"not applicable" semantics over silent omission.
- Use stable error codes and avoid leaking sensitive internal details.

## Related Stories

- Blocks: None
- Blocked By: None
- Related: See `test-matrix.md` and the feature spec.
