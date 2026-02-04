# US-2: Enforce reliability classes and “facts vs inferences” constraints

**Feature**: Rule Library v1 (Strict Schema + Reliability Classes)
**Feature ID**: rule-library-v1
**Size**: L
**Phase**: MVP
**Dependencies**: US-1

## Description

As a product owner and auditor, I want rules to be categorized into reliability classes with enforced constraints so that the system never makes stronger claims than the underlying evidence supports.

## Acceptance Criteria

- [ ] Reliability classes are exactly: `FACT[A]`, `FACT[B]`, `GATE[E]`, `IND[C]`, `IND[D]`.
- [ ] Each class has enforced constraints (facts vs inference, grade ceilings, allowed policy flags).
- [ ] `IND[*]` rules cannot be represented as “facts” in outputs.
- [ ] `FACT[*]` rules cannot carry probabilistic “strength” semantics beyond deterministic fact outputs (policy-defined).
- [ ] `GATE[E]` rules are treated as strict gates in downstream logic (confidence caps / insufficient evidence behavior).

## Technical Tasks

- [ ] Encode class constraints as validator rules (cross-field validation). (M)
- [ ] Implement class→evidence-grade ceiling mapping checks. (S)
- [ ] Implement “facts vs inference” output contract checks (prevent mislabeling). (M)
- [ ] Add CI tests to ensure every rule conforms to its class constraints. (S)
- [ ] Add a documentation generator for reliability-class constraints and examples. (S)
- [ ] Add golden fixtures ensuring class constraints do not regress without version bump. (M)

## Test Cases

### Happy Path

- **TC-001**: `FACT[A]` rule validates only when `facts_or_inferences=fact` and `max_evidence_grade=A`.
- **TC-002**: `FACT[B]` rule validates only when `facts_or_inferences=fact` and `max_evidence_grade=B`.
- **TC-003**: `GATE[E]` rule validates only when `facts_or_inferences=fact` and `max_evidence_grade=E`.
- **TC-004**: `IND[C]` rule validates only when `facts_or_inferences=inference` and `max_evidence_grade=C`.
- **TC-005**: `IND[D]` rule validates only when `facts_or_inferences=inference` and `max_evidence_grade=D`.
- **TC-006**: Downstream scoring/evidence grading uses class ceilings correctly (integration contract).

### Error Cases

- **TC-007**: `IND[C]` with `facts_or_inferences=fact` is rejected.
- **TC-008**: `FACT[B]` with `max_evidence_grade=A` is rejected.
- **TC-009**: Unknown class is rejected.
- **TC-010**: `policy.can_auto_block=true` rejected for disallowed classes/categories (policy).
- **TC-011**: `GATE[E]` missing recommended next steps is rejected (if policy requires).
- **TC-012**: `FACT[A]` rule missing provenance binding details is rejected (if policy requires).
- **TC-013**: `IND[D]` rule marked as “high confidence” is rejected (policy).
- **TC-014**: Class constraint errors are actionable (points to field + expected).

### Edge Cases

- **TC-015**: Classes remain stable across versions; adding a new class requires explicit version bump and migration plan.
- **TC-016**: Mixed bundles with multiple classes validate and sort deterministically.
- **TC-017**: Multiple rules in same category but different classes validate correctly.
- **TC-018**: Category `metadata` cannot host `FACT[A]` without explicit policy allowance.
- **TC-019**: “Strength” semantics for facts remain consistent (e.g., always 1.0) per policy.
- **TC-020**: Gate rules enforce downstream confidence cap behavior in integration tests.

### Non-Functional

- **TC-021**: Constraint validation adds minimal overhead to bundle validation.
- **TC-022**: Constraint violations emit metrics for operator monitoring (if surfaced).
- **TC-023**: Documentation generated from schema remains consistent with enforcement logic.

### Security / Abuse

- **TC-024**: Rules cannot claim higher evidence grade than allowed by class (enforced).
- **TC-025**: Downstream consumers cannot override class ceilings without explicit, versioned policy change.

## Implementation Notes

- If downstream systems depend on class semantics, treat class constraints as an API contract.

## Related Stories

- Blocks: US-5
- Blocked By: US-1
- Related: `features/signal-reliability-and-evidence-grading.md`
