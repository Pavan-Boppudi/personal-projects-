# US-1: Know whether an image is likely fully synthetic or partially AI-edited, with evidence highlights

**Feature**: AI-Generated and Edited Image Detection
**Feature ID**: ai-generated-and-edited-image-detection
**Size**: L
**Phase**: MVP
**Dependencies**: None

## Description

As a fraud analyst, I want to know whether an image is likely fully synthetic or partially AI-edited, with evidence highlights so that I can route the case appropriately and defend the decision.

## Acceptance Criteria

- [ ] Output includes both "fully generated" and "partially edited" likelihoods (or a documented equivalent).
- [ ] Confidence is calibrated on in-domain evaluation sets and tracked per model version.
- [ ] The system can output `insufficient_evidence` when input quality/laundering makes detection unreliable.
- [ ] Suspect regions are included when partial editing is likely (best-effort; may be empty if not supported).
- [ ] Model versions are explicitly returned in analysis results.
- [ ] When the model strongly influences a decision, provide at least one explainability artifact:
- [ ] a patch/region heatmap (preferred), and/or
- [ ] top contributing features/signals (frequency/noise/compression cues), and
- [ ] Handles edge case: Heavily recompressed / screenshot inputs (degrade gracefully).
- [ ] Behavior is tenant-scoped and workflow-scoped where applicable.

## Technical Tasks

- [ ] Implement: `ai_generation_score` (0..1): likelihood the image is fully synthetic. (S)
- [ ] Implement: `ai_edit_score` (0..1): likelihood the image contains AI-edited regions. (S)
- [ ] Implement: `suspect_regions` (optional): bounding boxes or coarse masks for likely edited areas. (S)
- [ ] Implement: `confidence` and uncertainty indicators (including "insufficient evidence" path). (S)
- [ ] Implement model invocation wrapper with timeouts, fallbacks, and version reporting. (M)
- [ ] Implement OCR/field extraction stage with bounded compute and explicit confidence outputs. (M)
- [ ] Update API contract and documentation for this capability (additive within version). (S)
- [ ] Define/confirm public and internal contracts (schema/versioning). (XS)
- [ ] Implement deterministic versioning for outputs and important decisions. (S)
- [ ] Add structured logging with correlation IDs (request/analysis/case). (S)
- [ ] Add unit tests for validation and deterministic behavior. (S)
- [ ] Add integration tests for end-to-end behavior and key failure modes. (M)
- [ ] Add/update documentation for operators and integrators (contract, configs, runbooks). (S)

## Test Cases

### Happy Path

- **TC-001**: meets acceptance criterion: Output includes both "fully generated" and "partially edited" likelihoods (or a documented equivalent).
- **TC-002**: meets acceptance criterion: Confidence is calibrated on in-domain evaluation sets and tracked per model version.
- **TC-003**: meets acceptance criterion: The system can output `insufficient_evidence` when input quality/laundering makes detection unreliable.
- **TC-004**: meets acceptance criterion: Suspect regions are included when partial editing is likely (best-effort; may be empty if not supported).
- **TC-005**: meets acceptance criterion: Model versions are explicitly returned in analysis results.
- **TC-006**: meets acceptance criterion: When the model strongly influences a decision, provide at least one explainability artifact:

### Error Cases

- **TC-007**: implements core behavior: `ai_generation_score` (0..1): likelihood the image is fully synthetic.
- **TC-008**: implements core behavior: `ai_edit_score` (0..1): likelihood the image contains AI-edited regions.
- **TC-009**: implements core behavior: `suspect_regions` (optional): bounding boxes or coarse masks for likely edited areas.
- **TC-010**: implements core behavior: `confidence` and uncertainty indicators (including "insufficient evidence" path).
- **TC-011**: handles edge case safely: Heavily recompressed / screenshot inputs
- **TC-012**: returns expected schema/outputs with required version fields
- **TC-013**: is deterministic for the same inputs under pinned versions/config
- **TC-014**: rejects invalid inputs with stable error code and remediation hint

### Edge Cases

- **TC-015**: applies rate limits and returns 429 with retry guidance
- **TC-016**: supports retries/idempotency without duplicating side effects (where applicable)
- **TC-017**: enforces tenant scoping (no cross-tenant access)
- **TC-018**: returns correct auth errors (401 vs 403) per auth state
- **TC-019**: handles missing/optional inputs with documented defaults
- **TC-020**: handles timeouts and dependency failures with safe fallback behavior

### Non-Functional

- **TC-021**: emits structured logs with correlation IDs and no sensitive payloads
- **TC-022**: emits metrics with safe tags (no PII / secrets)
- **TC-023**: handles concurrency safely (no races, consistent status transitions)

### Security / Abuse

- **TC-024**: handles boundary values (large payloads, long strings, extreme numeric values)
- **TC-025**: handles special characters and unicode safely in text fields

## Implementation Notes

- Keep outputs deterministic for the same inputs under the same versions/config.
- Prefer explicit applicability/"not applicable" semantics over silent omission.
- Use stable error codes and avoid leaking sensitive internal details.

## Related Stories

- Blocks: None
- Blocked By: None
- Related: See `test-matrix.md` and the feature spec.
