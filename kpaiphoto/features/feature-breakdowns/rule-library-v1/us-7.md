# US-7: Provide stable human explanations and next-step guidance per rule

**Feature**: Rule Library v1 (Strict Schema + Reliability Classes)
**Feature ID**: rule-library-v1
**Size**: M
**Phase**: V2
**Dependencies**: US-1

## Description

As a fraud analyst, I want every rule to include stable, plain-language explanations and recommended next steps so that evidence is actionable and audit-ready.

## Acceptance Criteria

- [ ] Each rule includes `explanations.what_we_saw` and `explanations.why_it_matters`.
- [ ] Each rule includes `probable_alternatives` where appropriate (to reduce false certainty).
- [ ] Each rule includes `recommended_next_steps` where appropriate (especially gates and weak indicators).
- [ ] Explanation text does not claim more than the rule class allows (facts vs inference discipline).
- [ ] Reason-code wording matches the explanation library taxonomy (where applicable).

## Technical Tasks

- [ ] Add validator checks for explanation presence and bounds on lists. (S)
- [ ] Add checks that explanations align with class constraints (no “confirmed tamper” for indicators). (M)
- [ ] Add tooling to export explanation catalog for UI/reporting use. (S)
- [ ] Add regression tests to prevent silent explanation wording drift (policy-defined). (M)
- [ ] Add review tooling to detect accusatory/harmful phrasing in explanations. (S)
- [ ] Document explanation style rules and link to reason-code taxonomy. (S)

## Test Cases

### Happy Path

- **TC-001**: Every rule includes both explanation fields.
- **TC-002**: Indicators use probabilistic language and include alternatives when appropriate.
- **TC-003**: Gates include next-step guidance to request better inputs.
- **TC-004**: Explanation export tool produces a complete catalog and is deterministic.
- **TC-005**: Explanation wording matches the taxonomy library where required.
- **TC-006**: Explanation changes are detected by regression suite if policy requires.

### Error Cases

- **TC-007**: Missing `what_we_saw` fails validation.
- **TC-008**: Missing `why_it_matters` fails validation.
- **TC-009**: Explanation claims “confirmed tamper” for an `IND[D]` rule fails validation (policy).
- **TC-010**: Excessively long alternatives list is rejected or truncated per policy.
- **TC-011**: Empty alternatives list where policy requires at least one yields validation error.
- **TC-012**: Unbounded free-text fields are rejected based on length limits.
- **TC-013**: Export tool rejects bundles that fail validation (no partial exports).
- **TC-014**: Explanation references unknown variables/placeholders fails validation (if templating used).

### Edge Cases

- **TC-015**: Localization-required rules include explanation text that references “where” without leaking internal coordinates formatting.
- **TC-016**: Explanation text remains meaningful even when rule evaluated as not applicable (policy).
- **TC-017**: Domain-specific rules include domain-safe language (no jargon that confuses analysts).
- **TC-018**: Multi-language support (if ever added) is versioned and does not change semantics.
- **TC-019**: Explanations remain stable across minor releases unless version bump policy allows change.
- **TC-020**: “Probable alternatives” list does not include accusatory phrasing (user harm reduction).

### Non-Functional

- **TC-021**: Explanation catalog export is small enough for embedding in SDKs or UI bundles if needed.
- **TC-022**: Searchability: rule explanations are indexed by rule_id/title.
- **TC-023**: Docs generation is automated from the rule library source of truth.

### Security / Abuse

- **TC-024**: Explanation export does not leak internal model names or infrastructure details.
- **TC-025**: Reason code taxonomy prevents injecting arbitrary reason codes via config.

## Implementation Notes

- Explanation text is part of the customer experience and audit trail; treat it as a contract.

## Related Stories

- Blocks: None
- Blocked By: US-1
- Related: `features/reason-code-taxonomy-and-explanation-library.md`, `features/evidence-reporting-and-explainability.md`
