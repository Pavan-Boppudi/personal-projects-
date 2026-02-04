# US-1: See the extracted expiry date and where it was read from, with confidence

**Feature**: OCR and Structured Field Consistency (Expiry Dates, Labels, Documents)
**Feature ID**: ocr-and-structured-field-consistency
**Size**: L
**Phase**: MVP
**Dependencies**: None

## Description

As a fraud analyst, I want to see the extracted expiry date and where it was read from, with confidence so that I can verify whether a suspicious edit is targeting that field.

## Acceptance Criteria

- [ ] Returns field ROIs + extracted text when possible; otherwise returns `fields=[]` with an explanation.
- [ ] Field extraction never becomes the sole reason to label an image as tampered (OCR can be wrong).
- [ ] Field ROIs feed into localization and domain-pack rules for expiry date and document field edits.
- [ ] Handles edge case: Curved packaging (degrade gracefully).
- [ ] Behavior is tenant-scoped and workflow-scoped where applicable.
- [ ] Errors are surfaced with stable error codes and remediation hints.

## Technical Tasks

- [ ] Implement: Find likely field regions using templates and/or learned detectors. (S)
- [ ] Implement: Output: candidate boxes with confidence and field type. (S)
- [ ] Implement: Extract text per ROI and compute OCR confidence. (S)
- [ ] Implement: Output: text + confidence + bounding boxes. (S)
- [ ] Implement: Date format validation: `DD/MM/YY`, `MM/YY`, `YYYY-MM-DD`, etc. (S)
- [ ] Implement: Range validation: not impossible (e.g., month 13). (S)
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

- **TC-001**: meets acceptance criterion: Returns field ROIs + extracted text when possible; otherwise returns `fields=[]` with an explanation.
- **TC-002**: meets acceptance criterion: Field extraction never becomes the sole reason to label an image as tampered (OCR can be wrong).
- **TC-003**: meets acceptance criterion: Field ROIs feed into localization and domain-pack rules for expiry date and document field edits.
- **TC-004**: implements core behavior: Find likely field regions using templates and/or learned detectors.
- **TC-005**: implements core behavior: Output: candidate boxes with confidence and field type.
- **TC-006**: implements core behavior: Extract text per ROI and compute OCR confidence.

### Error Cases

- **TC-007**: implements core behavior: Output: text + confidence + bounding boxes.
- **TC-008**: handles edge case safely: Curved packaging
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
