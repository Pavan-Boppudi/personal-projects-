# US-4: Return a deterministic, versioned result contract (facts vs inferences)

**Feature**: Image Intake and Analysis API
**Feature ID**: analysis-api
**Size**: M
**Phase**: V1
**Dependencies**: US-1

## Description

As a risk manager, I want analysis results to be deterministic and versioned (with a clear separation of facts vs inferences) so that I can investigate changes, regressions, and audit decisions reliably.

## Acceptance Criteria

- [ ] Result payload includes `analysis_id`, `status`, and (when completed) a full result object.
- [ ] Result includes required version fields: `decision_version`, `rule_library_version`, `config_version`, and `model_version` when models are used.
- [ ] `facts` contain deterministic observations (format, dimensions, decode status, etc.).
- [ ] `decision` contains `label`, `risk_score`, `confidence`, and `recommended_action`.
- [ ] Optional sections (`provenance`, `replay_detection`, `fields`, `localization`, `explainability`) have clear defaults when disabled/not present.
- [ ] Additive schema changes do not break older clients (backward compatibility discipline).
- [ ] Determinism invariant: same inputs + same versions/configs ⇒ same outputs (excluding timestamps and request IDs).

## Technical Tasks

- [ ] Define and freeze public schema for `facts`, `decision`, `probabilities`, and version fields. (S)
- [ ] Implement schema versioning strategy (API version + internal version fields). (S)
- [ ] Ensure all pipeline stages surface their own version strings deterministically. (S)
- [ ] Implement `recommended_action` mapping from score/grade with versioned thresholds. (S)
- [ ] Implement optional section gating (feature flags/config; omit or set `not_enabled`). (S)
- [ ] Add contract tests (golden JSON fixtures) for backward compatibility. (M)
- [ ] Add determinism tests (re-run same input under pinned versions). (M)

## Test Cases

For deeper coverage, see `test-matrix.md` (sections F and H).

### Happy Path

- **TC-001**: Completed result includes all required version fields.
- **TC-002**: `facts` include format and dimensions deterministically.
- **TC-003**: `decision` includes label, risk_score, confidence, and recommended_action.
- **TC-004**: Optional sections are present/absent per configuration with documented defaults.
- **TC-005**: Additive schema change is tolerated by a “strict old client” contract test.
- **TC-006**: Determinism holds for repeated analyses under pinned versions.

### Error Cases

- **TC-007**: Missing internal version string fails safe (error + diagnostics) rather than returning partial/ambiguous output.
- **TC-008**: Unknown enum values are never returned without version bump or explicit additive policy.
- **TC-009**: Pipeline stage failure sets stable failure status and error code without partial result corruption.
- **TC-010**: Invalid probability fields are rejected in CI via contract validation.
- **TC-011**: Disabled model stage returns `model_version` behavior per policy (absent vs `not_enabled`).
- **TC-012**: Disabled provenance stage returns `provenance.status=not_enabled` (or omitted) per policy.
- **TC-013**: Localization disabled results in omitted localization fields, not malformed placeholders.
- **TC-014**: Explainability disabled does not leak internal rule names.

### Edge Cases

- **TC-015**: Timestamp fields vary but do not affect determinism of substantive fields.
- **TC-016**: Different `config_version` yields different outputs as expected (threshold changes).
- **TC-017**: Same image across different tenants produces tenant-specific decisions if config differs.
- **TC-018**: Unknown/unsupported input returns either `label=insufficient_evidence` or error per policy consistently.
- **TC-019**: Probabilities invariants (sum to 1 vs not guaranteed) match the documented contract.
- **TC-020**: Very long reason_code arrays (if present) are bounded and truncated per contract.

### Non-Functional

- **TC-021**: Schema validation is fast and does not add significant latency.
- **TC-022**: Result serialization is stable (no non-deterministic ordering where it matters).
- **TC-023**: API docs / OpenAPI (if used) match actual payloads.

### Security / Abuse

- **TC-024**: Output never includes raw image bytes or extracted sensitive text unless explicitly enabled.
- **TC-025**: Version fields do not leak internal infrastructure details (only model/config identifiers).

## Implementation Notes

- Treat schema as a contract: add “golden fixture” tests and a compatibility story for every change.

## Related Stories

- Blocks: None
- Blocked By: US-1
- Related: US-3, `features/scoring-decisioning-and-routing.md`
