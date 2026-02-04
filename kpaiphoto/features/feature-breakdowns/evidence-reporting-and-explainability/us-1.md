# US-1: See why an image was flagged, with highlighted suspicious regions

**Feature**: Evidence Reporting and Explainability
**Feature ID**: evidence-reporting-and-explainability
**Size**: L
**Phase**: MVP
**Dependencies**: None

## Description

As a fraud analyst, I want to see why an image was flagged, with highlighted suspicious regions so that I can make a fast and defensible decision.

## Acceptance Criteria

- [ ] Evidence summary uses stable reason codes and plain-language notes.
- [ ] Report includes confidence and explicit caveats.
- [ ] When suspect regions exist, report includes coordinates and labels.
- [ ] Export includes model/config/decision versions and is reproducible for the same input.
- [ ] Handles edge case: No artifacts available (degrade gracefully).
- [ ] Behavior is tenant-scoped and workflow-scoped where applicable.
- [ ] Errors are surfaced with stable error codes and remediation hints.

## Technical Tasks

- [ ] Implement: **Evidence Summary**: top 3-5 reason codes with plain-language notes. (S)
- [ ] Implement: **Confidence/Caveats**: explain uncertainty drivers (low resolution, heavy recompression, occluded ROI). (S)
- [ ] Implement: **Region Highlights** (optional): bounding boxes/masks with labels (expiry date region, inpainted area). (S)
- [ ] Implement: **Recommended Next Actions**: allow/review/request more proof/block (policy-safe). (S)
- [ ] Implement: **Audit Metadata**: model versions, config/threshold versions, timestamps. (S)
- [ ] Implement: **Probabilistic view (calibrated)**: show class probabilities (clean/tampered/ai_generated/ai_edited) to support thresholding and reviewer intuition. (S)
- [ ] Implement model invocation wrapper with timeouts, fallbacks, and version reporting. (M)
- [ ] Implement OCR/field extraction stage with bounded compute and explicit confidence outputs. (M)
- [ ] Update API contract and documentation for this capability (additive within version). (S)
- [ ] Define/confirm public and internal contracts (schema/versioning). (XS)
- [ ] Implement deterministic versioning for outputs and important decisions. (S)
- [ ] Add structured logging with correlation IDs (request/analysis/case). (S)
- [ ] Add unit tests for validation and deterministic behavior. (S)
- [ ] Add integration tests for end-to-end behavior and key failure modes. (M)

## Test Cases

### Happy Path

- **TC-001**: meets acceptance criterion: Evidence summary uses stable reason codes and plain-language notes.
- **TC-002**: meets acceptance criterion: Report includes confidence and explicit caveats.
- **TC-003**: meets acceptance criterion: When suspect regions exist, report includes coordinates and labels.
- **TC-004**: meets acceptance criterion: Export includes model/config/decision versions and is reproducible for the same input.
- **TC-005**: implements core behavior: **Evidence Summary**: top 3-5 reason codes with plain-language notes.
- **TC-006**: implements core behavior: **Confidence/Caveats**: explain uncertainty drivers (low resolution, heavy recompression, occluded ROI).

### Error Cases

- **TC-007**: implements core behavior: **Region Highlights** (optional): bounding boxes/masks with labels (expiry date region, inpainted area).
- **TC-008**: implements core behavior: **Recommended Next Actions**: allow/review/request more proof/block (policy-safe).
- **TC-009**: handles edge case safely: No artifacts available
- **TC-010**: returns expected schema/outputs with required version fields
- **TC-011**: is deterministic for the same inputs under pinned versions/config
- **TC-012**: rejects invalid inputs with stable error code and remediation hint
- **TC-013**: applies rate limits and returns 429 with retry guidance
- **TC-014**: supports retries/idempotency without duplicating side effects (where applicable)

### Edge Cases

- **TC-015**: enforces tenant scoping (no cross-tenant access)
- **TC-016**: returns correct auth errors (401 vs 403) per auth state
- **TC-017**: handles missing/optional inputs with documented defaults
- **TC-018**: handles timeouts and dependency failures with safe fallback behavior
- **TC-019**: emits structured logs with correlation IDs and no sensitive payloads
- **TC-020**: emits metrics with safe tags (no PII / secrets)

### Non-Functional

- **TC-021**: handles concurrency safely (no races, consistent status transitions)
- **TC-022**: handles boundary values (large payloads, long strings, extreme numeric values)
- **TC-023**: handles special characters and unicode safely in text fields

### Security / Abuse

- **TC-024**: handles malformed JSON / invalid content types correctly (if applicable)
- **TC-025**: maintains backward compatibility within the versioned contract (additive changes)

## Implementation Notes

- Keep outputs deterministic for the same inputs under the same versions/config.
- Prefer explicit applicability/"not applicable" semantics over silent omission.
- Use stable error codes and avoid leaking sensitive internal details.

## Related Stories

- Blocks: None
- Blocked By: None
- Related: See `test-matrix.md` and the feature spec.
