# US-2: Validate and version rule bundles (schema, uniqueness, safety)

**Feature**: Forensics Rule Engine and Rule Library (Rules-First Baseline)
**Feature ID**: forensics-rule-engine-and-rule-library
**Size**: L
**Phase**: MVP
**Dependencies**: US-1

## Description

As an engineer operating KaiDetect, I want rule bundles to be validated, versioned, and safe to load so that the runtime evaluator remains deterministic and failures do not cause ambiguous or unsafe outputs.

## Acceptance Criteria

- [ ] Rule bundle validation enforces schema correctness (required fields, types).
- [ ] Rule IDs are unique; categories are from an allowed enum.
- [ ] Thresholds/parameters are validated and bounded (e.g., `[0,1]` where applicable).
- [ ] Notes templates are present and renderable (no missing variables at runtime).
- [ ] Bundle includes `rule_library_version` and integrity metadata (checksum/signature reference).
- [ ] Invalid bundle is rejected (never partially applied); last known good remains active.

## Technical Tasks

- [ ] Choose rule bundle format (YAML/JSON) and define JSON Schema (or equivalent validator). (S)
- [ ] Implement loader + validator for rule bundles (schema + semantic validation). (M)
- [ ] Implement bundle manifest metadata (version, checksum, build info). (S)
- [ ] Implement compatibility rules (what changes require version bump). (M)
- [ ] Add test fixtures for valid/invalid bundles and CI validation suite. (S)
- [ ] Integrate integrity verification hooks (signature/checksum) prior to activation. (M)

## Test Cases

For deeper coverage, see `test-matrix.md` (sections A and I).

### Happy Path

- **TC-001**: Valid bundle loads successfully and is activated for evaluation.
- **TC-002**: Bundle includes `rule_library_version` and checksum metadata.
- **TC-003**: Notes templates validate and render with example variables.
- **TC-004**: Additive rule addition is handled per documented compatibility policy.
- **TC-005**: CI validation catches a schema regression before release.
- **TC-006**: Loading the same bundle twice yields identical validation results (deterministic).

### Error Cases

- **TC-007**: Duplicate `rule_id` is rejected with stable error code (`RULE_BUNDLE_INVALID`).
- **TC-008**: Unknown `category` is rejected with stable error code.
- **TC-009**: Threshold outside allowed range is rejected with stable error code.
- **TC-010**: Missing notes template is rejected with stable error code.
- **TC-011**: Missing preconditions is rejected with stable error code.
- **TC-012**: Invalid YAML/JSON syntax is rejected with stable error code.
- **TC-013**: Checksum/signature mismatch is rejected with safe operator-facing error.
- **TC-014**: Partial/empty bundle download is rejected; last known good remains active.

### Edge Cases

- **TC-015**: Removing or renaming a rule requires a version bump; enforcement is tested.
- **TC-016**: Semantic changes to a rule require a version bump; enforcement is tested.
- **TC-017**: Bundle with extremely large notes templates is rejected or truncated per policy.
- **TC-018**: Bundle with extremely large number of rules is accepted/rejected per explicit limits.
- **TC-019**: Rule IDs are normalized consistently (case-sensitivity policy tested).
- **TC-020**: Validation errors pinpoint the exact `rule_id` and invalid field for operator actionability.

### Non-Functional

- **TC-021**: Bundle validation performance is acceptable for startup/rollout flows.
- **TC-022**: Bundle load failures emit metrics/logs without leaking full bundle contents.
- **TC-023**: Validation error messages are customer-safe when surfaced externally (if ever exposed).

### Security / Abuse

- **TC-024**: Bundle loader prevents path traversal and does not allow arbitrary file reads.
- **TC-025**: YAML parser protections prevent YAML bombs / excessive nesting DoS.

## Implementation Notes

- Keep validation strict; ambiguity here causes downstream audit and regression problems.

## Related Stories

- Blocks: US-6
- Blocked By: US-1
- Related: `features/rule-library-v1.md`, `features/signal-reliability-and-evidence-grading.md`

