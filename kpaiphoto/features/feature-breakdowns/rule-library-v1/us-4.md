# US-4: Guarantee explicit defaults and localization requirements per rule

**Feature**: Rule Library v1 (Strict Schema + Reliability Classes)
**Feature ID**: rule-library-v1
**Size**: M
**Phase**: V1
**Dependencies**: US-1

## Description

As a risk manager, I want every rule to define explicit defaults (thresholds, severity) and explicit localization requirements so that behavior is reproducible and downstream explanations/overlays are consistent.

## Acceptance Criteria

- [ ] Every rule has explicit `defaults.threshold` and `defaults.severity` (no unspecified values).
- [ ] Every rule declares whether location is required (`where_required`) and the localization type.
- [ ] If `where_required=true`, localization type is not `none`.
- [ ] Default thresholds are within safe ranges and are versioned.
- [ ] `recommended_next_steps` are present for gates and weak indicators (policy-defined).

## Technical Tasks

- [ ] Add validator checks for required defaults and localization constraints. (S)
- [ ] Add tooling to emit a “defaults table” for audit and review. (S)
- [ ] Add regression tests to detect accidental default changes within a version. (M)
- [ ] Add tests for where/localization invariants. (S)
- [ ] Define explicit bounds for list fields (alternatives/next steps) and enforce them. (S)
- [ ] Document default thresholds and localization requirements for v1. (S)

## Test Cases

### Happy Path

- **TC-001**: Every rule entry has `defaults.threshold` explicitly defined.
- **TC-002**: Every rule entry has `defaults.severity` explicitly defined.
- **TC-003**: `where_required=true` implies localization type is not `none`.
- **TC-004**: Default thresholds are within allowed ranges.
- **TC-005**: Defaults are stable within a version (regression fixture passes).
- **TC-006**: Defaults changes require a version bump per policy.

### Error Cases

- **TC-007**: Missing defaults fails validation.
- **TC-008**: Invalid threshold type fails validation (e.g., string where number/object expected).
- **TC-009**: Invalid severity enum fails validation.
- **TC-010**: `where_required=true` with `localization.type=none` fails validation.
- **TC-011**: Localization type `boxes/heatmap/mask` missing required subfields fails validation (policy-defined).
- **TC-012**: Missing recommended next steps for gate rule fails validation (if required).
- **TC-013**: Defaults outside range fail validation.
- **TC-014**: Rule without explanations is rejected (prevents opaque behavior).

### Edge Cases

- **TC-015**: Threshold objects (e.g., `trigger_strength_gte`) are validated strictly (known keys only).
- **TC-016**: Localization coordinate space is consistent across rules.
- **TC-017**: Rules with `localization.type=roi_box` still satisfy where constraints correctly.
- **TC-018**: Bounds on list lengths (probable alternatives / next steps) are enforced.
- **TC-019**: Defaults for deprecated rules remain frozen (no silent modifications).
- **TC-020**: Non-goal: system does not auto-infer missing defaults from archetypes unless explicitly inherited.

### Non-Functional

- **TC-021**: Defaults table generator is deterministic and diff-friendly.
- **TC-022**: CI includes a “defaults changed” check gate.
- **TC-023**: Documentation remains synchronized with defaults and constraints.

### Security / Abuse

- **TC-024**: Defaults cannot be overridden to unsafe values without authorization and audit trail (downstream).
- **TC-025**: Localization requirements prevent returning misleading overlays under low-quality gates.

## Implementation Notes

- Defaults are part of your safety posture; treat accidental changes as incidents (caught via regression tests).

## Related Stories

- Blocks: None
- Blocked By: US-1
- Related: `features/policy-simulator-and-threshold-tuning.md`
