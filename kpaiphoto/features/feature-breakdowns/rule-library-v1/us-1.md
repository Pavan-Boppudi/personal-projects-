# US-1: Define and validate the strict rule schema

**Feature**: Rule Library v1 (Strict Schema + Reliability Classes)
**Feature ID**: rule-library-v1
**Size**: L
**Phase**: MVP
**Dependencies**: None

## Description

As an engineer, I want a strict, machine-validated schema for every rule definition so that rule bundles are unambiguous, safe to interpret, and consistent across deployments.

## Acceptance Criteria

- [ ] Every rule entry validates against a strict schema with required fields (no implicit defaults).
- [ ] Rule IDs are unique and stable.
- [ ] Enumerated fields (`class`, `category`, `max_evidence_grade`, localization type) reject unknown values.
- [ ] Validation rejects incomplete rules (missing `defaults.threshold`, missing `policy`, missing `explanations`, etc.).
- [ ] Validation failures are operator-actionable (identify `rule_id` and invalid field).

## Technical Tasks

- [ ] Define a JSON Schema (or equivalent) for the v1 rule format. (M)
- [ ] Implement a validator that performs schema + semantic checks (uniqueness, ranges, enums). (M)
- [ ] Implement a “resolved rule” representation post-validation (ready for runtime use). (S)
- [ ] Create fixtures for valid and invalid rules and run them in CI. (S)
- [ ] Add a linter for rule IDs and naming conventions (e.g., uppercase snake). (S)
- [ ] Add a CI gate that validates `features/rule-library-v1.md` on every change. (S)

## Test Cases

### Happy Path

- **TC-001**: Valid rule entry passes schema validation.
- **TC-002**: Valid bundle with multiple rules passes uniqueness checks.
- **TC-003**: Archetype definitions validate as rules (or validate under a separate archetype schema, per policy).
- **TC-004**: Validator output includes a deterministic “resolved rule” representation.
- **TC-005**: Validation error output points to exact `rule_id` and field.
- **TC-006**: Validation is deterministic (same input yields same error list/order).

### Error Cases

- **TC-007**: Missing `id` fails validation.
- **TC-008**: Duplicate `id` fails validation.
- **TC-009**: Missing `class` fails validation.
- **TC-010**: Unknown `class` enum fails validation.
- **TC-011**: Missing `category` fails validation.
- **TC-012**: Unknown `category` enum fails validation.
- **TC-013**: Missing `defaults.threshold` fails validation.
- **TC-014**: Threshold out of range fails validation (policy-defined).

### Edge Cases

- **TC-015**: Extremely long strings in `title`/`explanations` are rejected or truncated per policy.
- **TC-016**: Unknown fields are rejected (strict schema) to prevent silent typos.
- **TC-017**: `cannot_be_sole_reason_for` accepts only allowed labels (enum).
- **TC-018**: Localization type `mask` requires additional required fields per policy (if any).
- **TC-019**: Preconditions list must be present even if empty; missing list fails.
- **TC-020**: YAML parsing protects against excessive nesting / YAML bombs (if YAML used).

### Non-Functional

- **TC-021**: Validation runs fast enough for CI and bundle publishing pipelines.
- **TC-022**: Error messages do not include secrets or internal file paths.
- **TC-023**: Validator supports incremental changes without nondeterministic ordering.

### Security / Abuse

- **TC-024**: Validator never executes arbitrary code from rule bundles (data-only).
- **TC-025**: Bundle loading prevents path traversal and does not read arbitrary files.

## Implementation Notes

- Treat schema validation as a production safety feature, not just a developer convenience.

## Related Stories

- Blocks: US-2, US-3, US-4, US-6, US-7
- Blocked By: None
- Related: `features/forensics-rule-engine-and-rule-library.md`
