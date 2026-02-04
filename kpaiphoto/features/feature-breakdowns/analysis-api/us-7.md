# US-7: Handle low-evidence inputs and boundary conditions predictably

**Feature**: Image Intake and Analysis API
**Feature ID**: analysis-api
**Size**: M
**Phase**: V2
**Dependencies**: US-1

## Description

As an integrator and analyst, I want the Analysis API to behave predictably when evidence is low or the system is under boundary conditions (small images, heavy compression, timeouts, backlog) so that my workflow can fail safe and request additional proof when needed.

## Acceptance Criteria

- [ ] Very small/low-quality inputs produce a deterministic “insufficient evidence” outcome or a deterministic validation failure (policy-driven).
- [ ] “Image laundering” indicators (heavy recompression/screenshot) reduce confidence and surface explicit caveats.
- [ ] Worker timeouts map to stable `status=failed` and/or safe retry behavior (policy-driven).
- [ ] Queue backlog behavior is safe (fast `202`, optional delay hints if available).
- [ ] All boundary behaviors are documented and testable (no undefined states).

## Technical Tasks

- [ ] Define policy for low-evidence handling: error vs `label=insufficient_evidence`. (S)
- [ ] Implement minimum image dimension checks with clear remediation messaging. (S)
- [ ] Implement “signal degraded” caveats for heavy compression/low resolution inputs. (S)
- [ ] Implement worker timeout and retry policy with stable failure codes. (M)
- [ ] Implement queue-backlog behavior (fast enqueue + optional delay estimate). (S)
- [ ] Add integration tests for boundary inputs and degraded evidence outputs. (M)

## Test Cases

For deeper coverage, see `test-matrix.md` (section H) and the “Edge Cases & Error Scenarios” in `features/analysis-api.md`.

### Happy Path

- **TC-001**: Normal image returns high-confidence decision with no degraded-signal caveats.
- **TC-002**: Slightly low-res image returns decision with reduced confidence and caveat (if applicable).
- **TC-003**: Heavy recompression returns explicit caveat and reduced confidence.
- **TC-004**: Backlog present still yields fast `202` response.
- **TC-005**: Retry policy on transient worker failure yields eventual completion.
- **TC-006**: Deterministic “insufficient evidence” behavior is consistent across repeats.

### Error Cases

- **TC-007**: Very small image triggers policy outcome (error code or `insufficient_evidence`) deterministically.
- **TC-008**: Worker timeout sets `status=failed` with stable `ANALYSIS_TIMEOUT` (example).
- **TC-009**: Queue outage returns stable `QUEUE_UNAVAILABLE` (example).
- **TC-010**: Storage outage returns stable error mapping and does not corrupt status.
- **TC-011**: Repeated polling during outage returns stable 5xx behavior with retry guidance.
- **TC-012**: “Insufficient evidence” outputs do not falsely claim tampering/AI generation.
- **TC-013**: Caveat list is bounded and uses documented enums (no free-text surprises).
- **TC-014**: Boundary behavior does not change silently across versions (requires version bump).

### Edge Cases

- **TC-015**: Screenshot-laundered image does not crash localization/explainability fields (if enabled).
- **TC-016**: Extremely noisy image does not produce overconfident output (policy-driven).
- **TC-017**: Extreme aspect ratios are handled deterministically or rejected with stable error codes.
- **TC-018**: Concurrent high-QPS does not produce inconsistent statuses or “stuck running” states.
- **TC-019**: Completed result remains stable until retention expiry.
- **TC-020**: Post-expiry behavior is deterministic (404 vs “expired” error code) per policy.

### Non-Functional

- **TC-021**: Metrics expose “insufficient evidence” rates by tenant/workflow safely.
- **TC-022**: Alerting can be configured on timeouts and backlog growth.
- **TC-023**: p95 queueing delay tracking works (when available).

### Security / Abuse

- **TC-024**: Adversarial inputs (decode bombs, malformed headers) fail safe without resource exhaustion.
- **TC-025**: Error responses for boundary conditions do not leak internal infrastructure details.

## Implementation Notes

- Low-evidence handling must be explicitly designed to avoid penalizing users for low-quality capture conditions.

## Related Stories

- Blocks: None
- Blocked By: US-1
- Related: `features/signal-reliability-and-evidence-grading.md`, `features/validation-checklist.md`
