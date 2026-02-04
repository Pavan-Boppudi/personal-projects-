# US-4: Handle errors and safe fallbacks

**Feature**: Manipulation Localization and AI Marking (Exact Edited Region)
**Feature ID**: manipulation-localization-and-ai-marking
**Size**: M
**Phase**: V1
**Dependencies**: US-1

## Description

As an integrator, I want clear, stable error handling for Manipulation Localization and AI Marking (Exact Edited Region) so that my workflows fail safe and predictably.

## Acceptance Criteria

- [ ] For known tampering datasets with ground-truth masks, localization meets target overlap (workflow-defined) and does not regress between releases.
- [ ] If the system returns `likely_tampered` or `likely_ai_edited`, it must also return at least one of: mask/heatmap/regions.
- [ ] If the system returns `likely_ai_generated`, it must return a global probability and explainability drivers; a "saliency/attention" heatmap is optional but recommended to help reviewers understand what the model reacted to (even if there is no single edited region).
- [ ] Handles error scenario: Mask generation disabled by retention policy (safe failure).
- [ ] Handles edge case: Fully AI-generated image (degrade gracefully).
- [ ] Behavior is tenant-scoped and workflow-scoped where applicable.

## Technical Tasks

- [ ] Define stable error code taxonomy for this feature surface. (S)
- [ ] Implement error mapping layer and safe customer-facing messages. (S)
- [ ] Add regression tests ensuring errors remain stable across releases. (M)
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

- **TC-001**: handles error scenario safely: Mask generation disabled by retention policy
- **TC-002**: handles edge case safely: Fully AI-generated image
- **TC-003**: returns expected schema/outputs with required version fields
- **TC-004**: is deterministic for the same inputs under pinned versions/config
- **TC-005**: rejects invalid inputs with stable error code and remediation hint
- **TC-006**: applies rate limits and returns 429 with retry guidance

### Error Cases

- **TC-007**: supports retries/idempotency without duplicating side effects (where applicable)
- **TC-008**: enforces tenant scoping (no cross-tenant access)
- **TC-009**: returns correct auth errors (401 vs 403) per auth state
- **TC-010**: handles missing/optional inputs with documented defaults
- **TC-011**: handles timeouts and dependency failures with safe fallback behavior
- **TC-012**: emits structured logs with correlation IDs and no sensitive payloads
- **TC-013**: emits metrics with safe tags (no PII / secrets)
- **TC-014**: handles concurrency safely (no races, consistent status transitions)

### Edge Cases

- **TC-015**: handles boundary values (large payloads, long strings, extreme numeric values)
- **TC-016**: handles special characters and unicode safely in text fields
- **TC-017**: handles malformed JSON / invalid content types correctly (if applicable)
- **TC-018**: maintains backward compatibility within the versioned contract (additive changes)
- **TC-019**: prevents injection via validation and parameterized queries
- **TC-020**: does not leak secrets via error messages, logs, or exports

### Non-Functional

- **TC-021**: supports replay/regression testing via fixtures under pinned versions
- **TC-022**: supports configuration rollbacks and reproducible investigations via version fields
- **TC-023**: behaves correctly under partial outages (degraded-but-safe behavior, no crashes)

### Security / Abuse

- **TC-024**: enforces bounded resource usage (no unbounded memory/CPU growth) under stress
- **TC-025**: ensures outputs are bounded in size (arrays truncated and noted per contract)

## Implementation Notes

- Keep outputs deterministic for the same inputs under the same versions/config.
- Prefer explicit applicability/"not applicable" semantics over silent omission.
- Use stable error codes and avoid leaking sensitive internal details.

## Related Stories

- Blocks: None
- Blocked By: US-1
- Related: See `test-matrix.md` and the feature spec.
