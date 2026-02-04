# US-4: Configure enable/disable and thresholds per tenant/workflow

**Feature**: Forensics Rule Engine and Rule Library (Rules-First Baseline)
**Feature ID**: forensics-rule-engine-and-rule-library
**Size**: M
**Phase**: V1
**Dependencies**: US-1

## Description

As a risk manager, I want to enable/disable rules and tune thresholds per tenant/workflow without code changes so that I can adapt sensitivity to each domain and quickly respond to fraud shifts.

## Acceptance Criteria

- [ ] Config exists per tenant/workflow for rule set selection and per-rule enable/disable.
- [ ] Thresholds/tunables can be overridden per tenant/workflow and are validated on write.
- [ ] Active configuration version is surfaced as `config_version` in analysis outputs.
- [ ] Config changes take effect without redeploys and are rollbackable.
- [ ] Unauthorized config changes are blocked; changes are audit logged.
- [ ] Invalid config is rejected; last known good remains active.

## Technical Tasks

- [ ] Define config schema for rule enablement and thresholds (per tenant/workflow). (S)
- [ ] Implement config distribution/read path in the rule engine runtime. (M)
- [ ] Implement validation for config writes (ranges, types, rule_id existence). (S)
- [ ] Implement `config_version` and change propagation semantics. (S)
- [ ] Implement safe rollback and canary controls for config changes. (M)
- [ ] Add tests for enable/disable and threshold effects on triggers. (M)

## Test Cases

For deeper coverage, see `test-matrix.md` (section F).

### Happy Path

- **TC-001**: Disabling a rule prevents it from being evaluated for a tenant/workflow.
- **TC-002**: Lowering a threshold increases triggers as expected; output includes `config_version`.
- **TC-003**: Config changes take effect without redeploy and are visible on subsequent analyses.
- **TC-004**: Rule set selection by workflow/domain pack is correct.
- **TC-005**: Rollback to previous config restores prior trigger behavior deterministically.
- **TC-006**: Config changes are audit logged with actor, timestamp, and diff.

### Error Cases

- **TC-007**: Invalid rule_id in config is rejected with stable error code.
- **TC-008**: Threshold out of range is rejected with stable error code.
- **TC-009**: Missing required config fields rejected with stable error code.
- **TC-010**: Config store outage falls back to last known good config and emits alertable signal.
- **TC-011**: Unauthorized config change attempt returns `403` and is audit logged.
- **TC-012**: Partial config update cannot leave runtime in mixed state (atomic apply).
- **TC-013**: Stale config_version is detected and handled per policy.
- **TC-014**: Canary config can be enabled for subset without impacting others.

### Edge Cases

- **TC-015**: Per-rule overrides do not affect unrelated rules (isolation).
- **TC-016**: Config changes are deterministic under concurrency (no last-write-wins surprises without versioning).
- **TC-017**: Config serialization preserves numeric precision and does not introduce drift.
- **TC-018**: Disabling an entire category works and updates coverage accordingly.
- **TC-019**: Enabling a new rule added in bundle respects compatibility policy.
- **TC-020**: Config for unknown workflow uses documented default behavior.

### Non-Functional

- **TC-021**: Config lookup latency is bounded and cached safely per tenant/workflow.
- **TC-022**: Config cache invalidation works on updates.
- **TC-023**: Metrics exist for config lookup failures and fallback usage.

### Security / Abuse

- **TC-024**: Config endpoints require authorization and are protected against injection.
- **TC-025**: Config audit logs are immutable/tamper-evident per platform policy.

## Implementation Notes

- Treat config as part of the decisioning contract: changes should version and be reproducible in investigations.

## Related Stories

- Blocks: None
- Blocked By: US-1
- Related: `features/policy-simulator-and-threshold-tuning.md`, `features/privacy-retention-and-audit-controls.md`

