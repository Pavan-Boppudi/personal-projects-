# US-7: Monitor rule health (hit rates, drift, regressions)

**Feature**: Forensics Rule Engine and Rule Library (Rules-First Baseline)
**Feature ID**: forensics-rule-engine-and-rule-library
**Size**: M
**Phase**: V2
**Dependencies**: US-1

## Description

As an SRE and product owner, I want monitoring for rule health and drift so that we can detect regressions, suspicious distribution shifts, and rule/library rollouts that increase false positives.

## Acceptance Criteria

- [ ] Metrics exist for rule hit rates by rule_id and by category (bounded cardinality strategy defined).
- [ ] Metrics exist for evaluation latency and budget-exceed events.
- [ ] Monitoring supports comparing hit rates across `rule_library_version` and `config_version`.
- [ ] Alerts can be configured for large shifts (spikes/drops) and error rates.
- [ ] Regression suite fixtures exist and run in CI for each bundle version (see adversarial suite).

## Technical Tasks

- [ ] Define metrics taxonomy and cardinality controls (per-rule sampling or top-K). (M)
- [ ] Emit evaluation time and budget metrics with tenant/workflow tags (safe). (S)
- [ ] Emit rule hit rates and category hit rates with version tags. (M)
- [ ] Implement dashboards and alert thresholds for drift and regressions (if in scope). (M)
- [ ] Integrate with regression harness/adversarial suite for bundle validation. (M)
- [ ] Write operator runbooks for investigating drifts and rollbacks by version. (S)

## Test Cases

For deeper coverage, see `test-matrix.md` (sections C and H) and `features/monitoring-drift-and-alerting.md`.

### Happy Path

- **TC-001**: Metrics emit rule hit rates by category for completed analyses.
- **TC-002**: Metrics include `rule_library_version` and `config_version` tags.
- **TC-003**: Budget-exceed events are measurable and alertable.
- **TC-004**: Dashboards can compare hit rates between two versions.
- **TC-005**: CI regression suite runs on fixture set and passes for known-good bundle.
- **TC-006**: Canary rollout health can be monitored separately from full rollout.

### Error Cases

- **TC-007**: Metrics system outage does not break rule evaluation (best-effort telemetry).
- **TC-008**: High-cardinality labels are rejected/dropped to prevent telemetry overload.
- **TC-009**: Regression suite fails when a rule’s behavior changes without version bump.
- **TC-010**: Alerting does not flap excessively (hysteresis / windowing).
- **TC-011**: Monitoring does not leak sensitive tenant identifiers beyond allowed scope.
- **TC-012**: Telemetry does not include raw signals or image content.
- **TC-013**: Logging for rule engine errors is redacted and actionable.
- **TC-014**: Version tag missing triggers CI/monitoring validation failure.

### Edge Cases

- **TC-015**: Rare rules do not cause cardinality explosion; handled via sampling/top-K strategy.
- **TC-016**: New rule addition does not break dashboards (schema evolution).
- **TC-017**: Sudden change in input mix (new domain) is distinguishable from regression via tags.
- **TC-018**: Tenant-specific configs do not pollute global drift baselines without segmentation.
- **TC-019**: Backfill/reprocessing jobs are tagged to avoid skewing online metrics.
- **TC-020**: Dual-run (A/B) evaluation can be monitored without mixing outputs (if supported).

### Non-Functional

- **TC-021**: Telemetry overhead remains low and does not impact evaluation latency materially.
- **TC-022**: Metrics retention is sufficient for investigations and rollbacks.
- **TC-023**: Monitoring supports SLA reporting for evaluation throughput and latency.

### Security / Abuse

- **TC-024**: Metrics endpoints are access-controlled; sensitive logs are protected.
- **TC-025**: Attackers cannot force cardinality DoS via crafted inputs (tag bounding).

## Implementation Notes

- Monitoring must be version-aware; otherwise rollouts are impossible to debug.

## Related Stories

- Blocks: None
- Blocked By: US-1
- Related: `features/adversarial-evaluation-and-regression-suite.md`
