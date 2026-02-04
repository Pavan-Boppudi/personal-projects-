# US-3: Enforce rule preconditions and bounded compute (safe evaluation)

**Feature**: Forensics Rule Engine and Rule Library (Rules-First Baseline)
**Feature ID**: forensics-rule-engine-and-rule-library
**Size**: M
**Phase**: MVP
**Dependencies**: US-1

## Description

As an engineer operating KaiDetect, I want every rule to declare explicit preconditions and for the engine to enforce bounded compute so that evaluation is safe (no invalid execution) and predictable under degraded inputs.

## Acceptance Criteria

- [ ] Rules declare preconditions (format, min resolution, required signals, ROI availability, etc.).
- [ ] Engine enforces preconditions consistently; rules failing preconditions are marked `not_applicable` (or omitted) per contract.
- [ ] JPEG-specific rules are not executed on non-JPEG inputs.
- [ ] Missing signals do not crash evaluation; they produce deterministic “not applicable” outcomes and coverage notes.
- [ ] Evaluation respects time and compute budgets; behavior on budget exceed is explicitly defined (partial + caveat, or fail safe).
- [ ] Coverage includes quality flags when evidence is degraded (heavy compression, low resolution, occlusion).

## Technical Tasks

- [ ] Define a precondition DSL/schema (required signals, formats, min dims, ROI presence). (S)
- [ ] Implement applicability evaluation and per-rule `applicability_status` output. (M)
- [ ] Implement “required signals” gating to prevent late-stage null dereferences. (S)
- [ ] Implement time budget enforcement and “stop conditions” with explicit output caveats. (M)
- [ ] Implement bounded on-demand computations for rules that need extra work (rate-limited and cancellable). (M)
- [ ] Add tests for format gating and missing-signal behavior. (S)

## Test Cases

For deeper coverage, see `test-matrix.md` (sections B, G, H).

### Happy Path

- **TC-001**: PNG input skips JPEG-only rules and records correct coverage.
- **TC-002**: ROI-dependent rule runs only when ROI is present.
- **TC-003**: Minimum-dimension rule marks low-res images as degraded via quality flags.
- **TC-004**: Missing optional signals do not prevent evaluation of independent rules.
- **TC-005**: Coverage includes `categories_evaluated` and `quality_flags` appropriately.
- **TC-006**: Preconditions are evaluated deterministically (same inputs ⇒ same applicability decisions).

### Error Cases

- **TC-007**: Missing required signal for a rule yields `not_applicable` (not exception).
- **TC-008**: Corrupt/invalid signal manifest yields stable validation failure upstream (or safe evaluation skip).
- **TC-009**: Time budget exceeded triggers defined policy (partial coverage + caveat).
- **TC-010**: On-demand computation failure yields stable per-rule failure and does not crash whole engine.
- **TC-011**: Rule with invalid precondition schema is rejected at bundle validation time.
- **TC-012**: Engine records that a rule was not evaluated due to missing prerequisites (auditability).
- **TC-013**: Heavy recompression triggers quality flags and reduces downstream confidence.
- **TC-014**: Unsupported image type results in appropriate not-applicable behavior across format-gated rules.

### Edge Cases

- **TC-015**: Mixed-format pipeline (upload PNG, later transcode) uses consistent “format basis” for rules.
- **TC-016**: Extremely large images do not cause unbounded memory use (bounded decode/feature usage).
- **TC-017**: Extremely small images do not produce overconfident “tampered” flags (policy-driven).
- **TC-018**: Occluded ROI results in coverage caveats instead of misleading triggers.
- **TC-019**: Rules with overlapping ROIs produce deterministic region outputs (no ordering flake).
- **TC-020**: Corrupted region coordinates are clamped/rejected deterministically.

### Non-Functional

- **TC-021**: Evaluation time remains within budget for typical inputs and typical rule count.
- **TC-022**: Budget exceed events emit metrics and are alertable.
- **TC-023**: Applicability stats (not_applicable rates) are emitted for monitoring.

### Security / Abuse

- **TC-024**: Adversarial inputs cannot trigger pathological on-demand compute loops (bounded and cancellable).
- **TC-025**: Engine never executes untrusted code from rule bundles (data-only evaluation).

## Implementation Notes

- Preconditions are not just correctness—they are a primary safety mechanism (prevent invalid inference and reduce false positives).

## Related Stories

- Blocks: US-5
- Blocked By: US-1
- Related: `features/forensics-signal-extraction.md`

