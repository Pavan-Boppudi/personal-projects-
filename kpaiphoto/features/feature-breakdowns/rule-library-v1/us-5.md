# US-5: Enforce policy constraints (no single-signal convictions; strict gates)

**Feature**: Rule Library v1 (Strict Schema + Reliability Classes)
**Feature ID**: rule-library-v1
**Size**: M
**Phase**: V1
**Dependencies**: US-2

## Description

As a product owner, I want explicit policy constraints encoded in rule definitions and enforced in downstream systems so that no workflow can treat weak evidence as a conviction and quality gates force safe outcomes.

## Acceptance Criteria

- [ ] `cannot_be_sole_reason_for` is present and enforced for applicable outcomes.
- [ ] `IND[D]` rules are never allowed to be the sole driver of a punitive action.
- [ ] `GATE[E]` rules, when triggered, force confidence caps / `insufficient_evidence` outcomes per policy.
- [ ] Policy rules are versioned and testable (fixtures cover key failure modes).
- [ ] Conflicting evidence results in explicit caveats rather than overconfident outputs.

## Technical Tasks

- [ ] Define a “policy enforcement” layer that consumes rule metadata and enforces constraints. (M)
- [ ] Implement tests for “sole reason” prevention across outputs and decision routes. (M)
- [ ] Implement tests for gate-trigger behavior affecting localization and confidence caps. (M)
- [ ] Add fixtures for common policy-violation regressions (CI). (S)
- [ ] Document the policy precedence rules (gates vs indicators) and keep it versioned. (S)
- [ ] Add CI checks that fail if a rule’s policy fields change without version bump. (M)

## Test Cases

### Happy Path

- **TC-001**: `IND[D]` rule alone cannot produce `block` decision (policy enforced).
- **TC-002**: `IND[C]` alone cannot produce punitive decision unless explicitly allowed via corroboration config.
- **TC-003**: Two independent indicators can satisfy corroboration and permit stronger action (policy-driven).
- **TC-004**: When `GATE[E]` triggers, decision becomes `insufficient_evidence` or confidence is capped per policy.
- **TC-005**: When `GATE[E]` triggers, localization masks are suppressed or degraded per policy.
- **TC-006**: Policy changes require versioning and are reproducible in investigations.

### Error Cases

- **TC-007**: Missing `cannot_be_sole_reason_for` fails validation (if required for class).
- **TC-008**: Policy enforcement layer detects and blocks a would-be sole-reason violation.
- **TC-009**: Gate trigger incorrectly ignored is caught by regression fixture.
- **TC-010**: Corroboration counting incorrectly treats same-category rules as independent; regression test fails.
- **TC-011**: Metadata-only triggers cannot elevate to punitive action; regression test fails if violated.
- **TC-012**: Conflicting evidence produces caveat and reduced confidence rather than contradictory outputs.
- **TC-013**: Policy enforcement never “upgrades” weak evidence to a fact.
- **TC-014**: Policy enforcement emits stable, audit-friendly reason codes for why a punitive action was blocked (if exposed).

### Edge Cases

- **TC-015**: Multiple gates trigger simultaneously; resulting behavior is deterministic and conservative.
- **TC-016**: Gate triggers late in pipeline still override earlier stages (consistent precedence).
- **TC-017**: Partial rule evaluation still respects policy constraints (no punitive actions on partial evidence).
- **TC-018**: Customer overrides cannot disable non-negotiables without explicit super-admin/contract change (policy).
- **TC-019**: Boundary thresholds (==) behave deterministically (>= vs >).
- **TC-020**: Cross-version comparisons show which policy version applied to a decision.

### Non-Functional

- **TC-021**: Policy enforcement adds minimal overhead in the hot path.
- **TC-022**: Policy enforcement logs are redacted and tenant-scoped.
- **TC-023**: CI policy fixtures run fast and are stable.

### Security / Abuse

- **TC-024**: Attackers cannot bypass gates by crafting inputs that produce partial outputs.
- **TC-025**: Policy enforcement prevents dangerous “auto-block” from untrusted indicator rules.

## Implementation Notes

- This is where “safe by default” lives; treat policy enforcement tests as release blockers.

## Related Stories

- Blocks: None
- Blocked By: US-2
- Related: `features/scoring-decisioning-and-routing.md`
