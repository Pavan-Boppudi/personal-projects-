# US-1: See evidence signals that indicate where an image may have been modified

**Feature**: Forensics Signal Extraction (Metadata + Pixel)
**Feature ID**: forensics-signal-extraction
**Size**: L
**Phase**: MVP
**Dependencies**: None

## Description

As a fraud analyst, I want to see evidence signals that indicate where an image may have been modified so that I can make faster, more defensible decisions.

## Acceptance Criteria

- [ ] Signal extraction produces a stable schema (signal names and semantics versioned).
- [ ] Each signal provides: `name`, `score`, `strength`, and `notes` suitable for evidence reporting.
- [ ] Signal extraction completes within the latency budget (or supports progressive/async completion).
- [ ] The system can disable individual detectors via configuration/feature flags.
- [ ] Signal extraction is robust to common transformations (resave, resize) and degrades gracefully (lower confidence rather than incorrect certainty).
- [ ] Handles edge case: PNG inputs without JPEG structure (degrade gracefully).
- [ ] Behavior is tenant-scoped and workflow-scoped where applicable.
- [ ] Errors are surfaced with stable error codes and remediation hints.

## Technical Tasks

- [ ] Implement: a set of signal scores (0..1) with notes. (S)
- [ ] Implement: optional per-pixel/region **evidence maps** for certain detectors (usable for exact edited-region marking). (S)
- [ ] Implement: and a signal manifest used for downstream fusion and reporting. (S)
- [ ] Implement: **Metadata-derived** (best-effort): EXIF presence/consistency, software tags, timestamps plausibility. (S)
- [ ] Implement: **Compression and recompression**: JPEG quantization inconsistencies, block artifact analysis, recompression likelihood. (S)
- [ ] Implement: **Error-level style signals**: controlled recompression delta features (not necessarily an exposed "ELA image" but equivalent features). (S)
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

- **TC-001**: meets acceptance criterion: Signal extraction produces a stable schema (signal names and semantics versioned).
- **TC-002**: meets acceptance criterion: Each signal provides: `name`, `score`, `strength`, and `notes` suitable for evidence reporting.
- **TC-003**: meets acceptance criterion: Signal extraction completes within the latency budget (or supports progressive/async completion).
- **TC-004**: meets acceptance criterion: The system can disable individual detectors via configuration/feature flags.
- **TC-005**: meets acceptance criterion: Signal extraction is robust to common transformations (resave, resize) and degrades gracefully (lower confidence rather than incorrect certainty).
- **TC-006**: implements core behavior: a set of signal scores (0..1) with notes

### Error Cases

- **TC-007**: implements core behavior: optional per-pixel/region **evidence maps** for certain detectors (usable for exact edited-region marking)
- **TC-008**: implements core behavior: and a signal manifest used for downstream fusion and reporting.
- **TC-009**: implements core behavior: **Metadata-derived** (best-effort): EXIF presence/consistency, software tags, timestamps plausibility.
- **TC-010**: handles edge case safely: PNG inputs without JPEG structure
- **TC-011**: returns expected schema/outputs with required version fields
- **TC-012**: is deterministic for the same inputs under pinned versions/config
- **TC-013**: rejects invalid inputs with stable error code and remediation hint
- **TC-014**: applies rate limits and returns 429 with retry guidance

### Edge Cases

- **TC-015**: supports retries/idempotency without duplicating side effects (where applicable)
- **TC-016**: enforces tenant scoping (no cross-tenant access)
- **TC-017**: returns correct auth errors (401 vs 403) per auth state
- **TC-018**: handles missing/optional inputs with documented defaults
- **TC-019**: handles timeouts and dependency failures with safe fallback behavior
- **TC-020**: emits structured logs with correlation IDs and no sensitive payloads

### Non-Functional

- **TC-021**: emits metrics with safe tags (no PII / secrets)
- **TC-022**: handles concurrency safely (no races, consistent status transitions)
- **TC-023**: handles boundary values (large payloads, long strings, extreme numeric values)

### Security / Abuse

- **TC-024**: handles special characters and unicode safely in text fields
- **TC-025**: handles malformed JSON / invalid content types correctly (if applicable)

## Implementation Notes

- Keep outputs deterministic for the same inputs under the same versions/config.
- Prefer explicit applicability/"not applicable" semantics over silent omission.
- Use stable error codes and avoid leaking sensitive internal details.

## Related Stories

- Blocks: None
- Blocked By: None
- Related: See `test-matrix.md` and the feature spec.
