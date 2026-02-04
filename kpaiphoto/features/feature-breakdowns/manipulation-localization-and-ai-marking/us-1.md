# US-1: See exactly which part of the image appears edited and how confident we are

**Feature**: Manipulation Localization and AI Marking (Exact Edited Region)
**Feature ID**: manipulation-localization-and-ai-marking
**Size**: M
**Phase**: MVP
**Dependencies**: None

## Description

As a fraud analyst, I want to see exactly which part of the image appears edited and how confident we are so that I can make quick, defensible decisions and request the right follow-up proof.

## Acceptance Criteria

- [ ] For known tampering datasets with ground-truth masks, localization meets target overlap (workflow-defined) and does not regress between releases.
- [ ] If the system returns `likely_tampered` or `likely_ai_edited`, it must also return at least one of: mask/heatmap/regions.
- [ ] If the system returns `likely_ai_generated`, it must return a global probability and explainability drivers; a "saliency/attention" heatmap is optional but recommended to help reviewers understand what the model reacted to (even if there is no single edited region).
- [ ] UI supports keyboard navigation, focus management, and screen-reader friendly labeling.
- [ ] Behavior is tenant-scoped and workflow-scoped where applicable.
- [ ] Errors are surfaced with stable error codes and remediation hints.

## Technical Tasks

- [ ] Implement UI views/components with loading/empty/error states. (S)
- [ ] Implement keyboard navigation, focus management, and ARIA labeling. (S)
- [ ] Add UI e2e tests for key workflows. (S)
- [ ] Define/confirm public and internal contracts (schema/versioning). (XS)
- [ ] Implement deterministic versioning for outputs and important decisions. (S)
- [ ] Add structured logging with correlation IDs (request/analysis/case). (S)
- [ ] Add unit tests for validation and deterministic behavior. (S)
- [ ] Add integration tests for end-to-end behavior and key failure modes. (M)
- [ ] Add/update documentation for operators and integrators (contract, configs, runbooks). (S)

## Test Cases

### Happy Path

- **TC-001**: returns expected schema/outputs with required version fields
- **TC-002**: is deterministic for the same inputs under pinned versions/config
- **TC-003**: rejects invalid inputs with stable error code and remediation hint
- **TC-004**: applies rate limits and returns 429 with retry guidance
- **TC-005**: supports retries/idempotency without duplicating side effects (where applicable)
- **TC-006**: enforces tenant scoping (no cross-tenant access)

### Error Cases

- **TC-007**: returns correct auth errors (401 vs 403) per auth state
- **TC-008**: handles missing/optional inputs with documented defaults
- **TC-009**: handles timeouts and dependency failures with safe fallback behavior
- **TC-010**: emits structured logs with correlation IDs and no sensitive payloads
- **TC-011**: emits metrics with safe tags (no PII / secrets)
- **TC-012**: handles concurrency safely (no races, consistent status transitions)
- **TC-013**: handles boundary values (large payloads, long strings, extreme numeric values)
- **TC-014**: handles special characters and unicode safely in text fields

### Edge Cases

- **TC-015**: handles malformed JSON / invalid content types correctly (if applicable)
- **TC-016**: maintains backward compatibility within the versioned contract (additive changes)
- **TC-017**: prevents injection via validation and parameterized queries
- **TC-018**: does not leak secrets via error messages, logs, or exports
- **TC-019**: supports replay/regression testing via fixtures under pinned versions
- **TC-020**: supports configuration rollbacks and reproducible investigations via version fields

### Non-Functional

- **TC-021**: behaves correctly under partial outages (degraded-but-safe behavior, no crashes)
- **TC-022**: enforces bounded resource usage (no unbounded memory/CPU growth) under stress
- **TC-023**: ensures outputs are bounded in size (arrays truncated and noted per contract)

### Security / Abuse

- **TC-024**: ensures enums use documented values only (no unexpected free-text)
- **TC-025**: ensures timestamps/ids vary without affecting substantive determinism

## Implementation Notes

- Keep outputs deterministic for the same inputs under the same versions/config.
- Prefer explicit applicability/"not applicable" semantics over silent omission.
- Use stable error codes and avoid leaking sensitive internal details.

## Related Stories

- Blocks: None
- Blocked By: None
- Related: See `test-matrix.md` and the feature spec.
