# US-3: Support archetypes/inheritance with safe override rules

**Feature**: Rule Library v1 (Strict Schema + Reliability Classes)
**Feature ID**: rule-library-v1
**Size**: M
**Phase**: MVP
**Dependencies**: US-1

## Description

As an engineer, I want archetypes and constrained inheritance so that we reduce repetition across rules while preserving strictness and avoiding ambiguous overrides.

## Acceptance Criteria

- [ ] Archetypes define reusable templates for common rule structures.
- [ ] Rules may `inherits: ARCHETYPE_ID` and override only explicitly-allowed keys.
- [ ] Inheritance resolution is deterministic and produces a fully materialized rule.
- [ ] Unknown or disallowed override keys fail validation.
- [ ] Inheritance cannot change reliability class unless explicitly allowed by policy.

## Technical Tasks

- [ ] Define inheritance resolution rules and allowed override keys. (S)
- [ ] Implement inheritance resolver as part of bundle validation pipeline. (M)
- [ ] Implement “resolved rule” output for runtime use and for debugging. (S)
- [ ] Add tests for inheritance correctness and override enforcement. (S)
- [ ] Add cycle detection and clear errors for inheritance graphs. (S)
- [ ] Add tooling to dump resolved rules for audit/debug and diffing. (S)

## Test Cases

### Happy Path

- **TC-001**: Rule inheriting from an archetype resolves into a complete rule.
- **TC-002**: Allowed override keys apply correctly and only to permitted fields.
- **TC-003**: Inheritance resolution is deterministic (stable ordering and output).
- **TC-004**: Multiple layers of inheritance (if allowed) resolve correctly or are rejected per policy.
- **TC-005**: Resolved rule retains archetype’s class ceilings and policy defaults unless explicitly overridden.
- **TC-006**: Resolver emits actionable errors when inheritance fails.

### Error Cases

- **TC-007**: Inherits unknown archetype ID fails validation.
- **TC-008**: Override includes disallowed key fails validation.
- **TC-009**: Override attempts to change `class` fails validation (unless policy allows).
- **TC-010**: Override removes required field (e.g., clears `defaults.threshold`) fails validation.
- **TC-011**: Inheritance cycle is detected and rejected.
- **TC-012**: Conflicting overrides across multiple layers are rejected or resolved per policy deterministically.
- **TC-013**: Archetype missing required base fields fails validation.
- **TC-014**: Inheritance changes localization type without updating required fields fails validation.

### Edge Cases

- **TC-015**: Large bundles with many inherited rules still resolve within time budget.
- **TC-016**: Resolver preserves stable rule IDs and does not auto-rename.
- **TC-017**: Override order does not change semantics (no non-deterministic merges).
- **TC-018**: Partial archetype override does not create “implicit defaults”.
- **TC-019**: Error messages identify both the child rule and the parent archetype.
- **TC-020**: Resolver output is stable across language/runtime versions (serialization).

### Non-Functional

- **TC-021**: Resolver performance is linear-ish in rule count (no pathological blowups).
- **TC-022**: Tooling can print resolved rules for audit/debugging.
- **TC-023**: CI validates resolved bundle, not just raw inputs.

### Security / Abuse

- **TC-024**: Inheritance cannot be used to bypass class constraints.
- **TC-025**: Inheritance cannot introduce unexpected fields that downstream consumers might interpret unsafely.

## Implementation Notes

- Keep allowed override keys minimal; every extra override surface increases ambiguity risk.

## Related Stories

- Blocks: None
- Blocked By: US-1
- Related: US-2
