# US-5: Enforce corroboration rules and reliability classes to prevent overconfidence

**Feature**: Forensics Rule Engine and Rule Library (Rules-First Baseline)
**Feature ID**: forensics-rule-engine-and-rule-library
**Size**: M
**Phase**: V1
**Dependencies**: US-1

## Description

As a product owner and risk manager, I want the rule engine to support corroboration constraints and reliability classes so that it does not produce overconfident “tampered/AI” outcomes from weak or correlated evidence.

## Acceptance Criteria

- [ ] Rules declare reliability class/severity (per `features/rule-library-v1.md`).
- [ ] Engine supports corroboration constraints, e.g.:
  - require ≥2 independent categories above threshold, OR
  - allow explicit “high-confidence” rules to satisfy alone (rare, explicitly marked).
- [ ] Weak categories (e.g., metadata) cannot alone imply tampering.
- [ ] Output includes enough metadata for downstream decisioning to apply evidence grades and reasoning.
- [ ] Conflicting evidence yields explicit caveats and/or reduced confidence downstream.

## Technical Tasks

- [ ] Implement category-independence and corroboration evaluation logic. (M)
- [ ] Implement reliability class metadata in rule schema and outputs. (S)
- [ ] Add policy configuration hooks (per workflow) for corroboration thresholds. (M)
- [ ] Add tests for “single weak category” does not elevate to high-confidence. (M)
- [ ] Integrate with evidence grading outputs (evidence grade inputs to scoring). (S)
- [ ] Add golden fixtures for corroboration edge cases (CI regression gate). (S)

## Test Cases

For deeper coverage, see `test-matrix.md` (section E) and `features/signal-reliability-and-evidence-grading.md`.

### Happy Path

- **TC-001**: Two independent categories above threshold satisfy corroboration requirement.
- **TC-002**: Explicit high-confidence rule satisfies corroboration alone (if configured).
- **TC-003**: Metadata-only triggers do not produce high-confidence tampered outcome.
- **TC-004**: Output includes categories_triggered and reliability metadata needed for evidence grading.
- **TC-005**: Conflicting category evidence yields caveats and reduced confidence downstream.
- **TC-006**: Corroboration policy differs by workflow and is reflected in `config_version`.

### Error Cases

- **TC-007**: Rule missing reliability class is rejected at bundle validation time.
- **TC-008**: Corroboration policy misconfiguration is rejected and last known good used.
- **TC-009**: Category mapping mismatch is detected (unknown categories rejected).
- **TC-010**: Corroboration evaluation does not crash when category list empty (safe default).
- **TC-011**: Overlapping categories do not count as “independent” incorrectly.
- **TC-012**: “High-confidence” flag cannot be set for rules in disallowed categories (policy).
- **TC-013**: Conflicting evidence does not lead to contradictory output fields (consistent caveats).
- **TC-014**: Corroboration metadata does not leak internal rule implementation details.

### Edge Cases

- **TC-015**: Single strong compression signal but no corroboration yields “needs review” posture.
- **TC-016**: Laundering flags reduce confidence even when other categories trigger.
- **TC-017**: Low-quality inputs prevent corroboration from being satisfied (policy-driven).
- **TC-018**: Multiple rules in same category do not satisfy “two independent categories” requirement.
- **TC-019**: Corroboration thresholds near boundaries behave deterministically (>= vs >).
- **TC-020**: Evidence grade mapping remains stable across releases under versioning.

### Non-Functional

- **TC-021**: Corroboration logic adds negligible overhead to evaluation time.
- **TC-022**: Metrics exist for “corroboration satisfied” rates per workflow.
- **TC-023**: Regression suite includes fixtures for corroboration edge cases.

### Security / Abuse

- **TC-024**: Adversarial manipulation cannot force overconfident output from weak categories.
- **TC-025**: Policy changes are audited and access-controlled.

## Implementation Notes

- Corroboration is central to reducing false positives; test it extensively with adversarial and degraded inputs.

## Related Stories

- Blocks: None
- Blocked By: US-1
- Related: `features/scoring-decisioning-and-routing.md`, `features/adversarial-evaluation-and-regression-suite.md`
