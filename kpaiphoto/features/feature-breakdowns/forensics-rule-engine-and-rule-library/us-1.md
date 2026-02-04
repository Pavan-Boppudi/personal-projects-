# US-1: Evaluate a rule library deterministically and produce a rule evidence report

**Feature**: Forensics Rule Engine and Rule Library (Rules-First Baseline)
**Feature ID**: forensics-rule-engine-and-rule-library
**Size**: L
**Phase**: MVP
**Dependencies**: None

## Description

As a fraud analyst (and downstream decisioning system), I want the rules engine to evaluate a deterministic rule library and return a structured, auditable rule evidence report so that I can understand *why* an image was flagged, not just the score.

## Acceptance Criteria

- [ ] Engine consumes normalized image + signal manifest (from signal extraction).
- [ ] Engine selects the correct rule set for a given tenant/workflow/domain pack.
- [ ] Engine emits a rule evidence report containing:
  - triggered rules with `rule_id`, `category`, `strength`, and plain-language `notes`
  - suspect regions when applicable (bounded coordinates)
  - coverage summary (`categories_evaluated`, `categories_triggered`, `quality_flags`)
- [ ] Outputs include `rule_library_version`.
- [ ] Evaluation is deterministic for the same inputs + versions/configs.

## Technical Tasks

- [ ] Define the normalized rule evidence output schema used by downstream systems. (S)
- [ ] Implement rule evaluator runtime (iterate rules, evaluate, emit report). (M)
- [ ] Implement category coverage aggregation and quality flags. (S)
- [ ] Implement region output normalization and bounds checking. (S)
- [ ] Implement rule set selection by workflow/domain pack and config versioning. (S)
- [ ] Implement deterministic serialization rules (ordering, rounding, stable notes rendering). (M)
- [ ] Add unit tests for determinism and schema validity. (S)
- [ ] Add integration tests using fixture images and signal manifests. (M)

## Test Cases

For deeper coverage, see `test-matrix.md` (sections C and D).

### Happy Path

- **TC-001**: Given a valid signal manifest, engine returns a rule report with `rule_library_version`.
- **TC-002**: Triggered rules include `rule_id`, `category`, `strength`, and `notes`.
- **TC-003**: Region-bearing rule emits a region bounded within image dimensions.
- **TC-004**: Coverage contains evaluated and triggered category lists.
- **TC-005**: Quality flags are present when input is degraded (e.g., heavy compression).
- **TC-006**: Same inputs + same versions produce identical outputs (determinism).

### Error Cases

- **TC-007**: Missing required signals yields safe failure behavior (no crash; stable error code or caveat).
- **TC-008**: Missing rule set for workflow yields safe fallback (default set) or stable error per policy.
- **TC-009**: Notes rendering failure does not crash evaluation; yields safe placeholder and diagnostic.
- **TC-010**: Invalid region coordinates are rejected/sanitized deterministically.
- **TC-011**: Corrupt signal manifest schema yields stable validation error.
- **TC-012**: Engine time budget exceed yields policy behavior (partial coverage + caveat, or fail safe).
- **TC-013**: Output schema validation fails CI if any required field missing.
- **TC-014**: Rule evaluator exception does not crash whole analysis pipeline (caught + mapped).

### Edge Cases

- **TC-015**: Non-JPEG input results in JPEG-only rules marked not applicable (no misleading triggers).
- **TC-016**: Very small images yield coverage/quality flags and reduced confidence downstream.
- **TC-017**: Laundered images (screenshot/recapture) yield appropriate quality flags.
- **TC-018**: Conflicting categories yield explicit caveats rather than overconfident flags.
- **TC-019**: Output ordering is stable (rule list and categories sorted deterministically).
- **TC-020**: Strength serialization is stable (rounding policy applied consistently).

### Non-Functional

- **TC-021**: Rule evaluation stays within time budget for typical rule library size.
- **TC-022**: Metrics emitted: rule hit rates by category and overall evaluation time.
- **TC-023**: Traces link rule evaluation to analysis/job identifiers.

### Security / Abuse

- **TC-024**: Notes templates are safe for downstream rendering (no injection; plain text output).
- **TC-025**: Rule report contains no raw image bytes or sensitive extracted data by default.

## Implementation Notes

- Keep rule evaluation pure and deterministic: avoid randomness, wall-clock dependent features, and non-deterministic iteration.

## Related Stories

- Blocks: US-2, US-3, US-4, US-5, US-7
- Blocked By: None
- Related: `features/forensics-signal-extraction.md`, `features/evidence-reporting-and-explainability.md`
