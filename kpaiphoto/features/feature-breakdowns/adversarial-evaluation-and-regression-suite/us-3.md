# US-3: Configure feature settings per tenant/workflow

**Feature**: Adversarial Evaluation and Regression Suite
**Feature ID**: adversarial-evaluation-and-regression-suite
**Size**: S
**Phase**: MVP
**Dependencies**: US-1

## Description

As a tenant admin, I want to configure and enable/disable Adversarial Evaluation and Regression Suite per workflow so that I can control behavior without redeploys.

## Acceptance Criteria

- [ ] Every rule library release runs the regression suite with pass/fail gates.
- [ ] Evaluation reports are versioned and stored alongside the released rule/model versions.
- [ ] The suite supports slice-based reporting (domain pack, workflow, capture conditions).
- [ ] Supports: **Datasets**
- [ ] Supports: clean/legit images
- [ ] Configuration changes take effect without redeploys and are validated on write.
- [ ] Behavior is tenant-scoped and workflow-scoped where applicable.
- [ ] Errors are surfaced with stable error codes and remediation hints.

## Technical Tasks

- [ ] Define per-tenant/workflow configuration schema and defaults. (S)
- [ ] Implement config validation (ranges, enums) and persistence. (S)
- [ ] Expose `config_version` in outputs for audit and investigations. (S)
- [ ] Define/confirm public and internal contracts (schema/versioning). (XS)
- [ ] Implement deterministic versioning for outputs and important decisions. (S)
- [ ] Add structured logging with correlation IDs (request/analysis/case). (S)
- [ ] Add unit tests for validation and deterministic behavior. (S)
- [ ] Add integration tests for end-to-end behavior and key failure modes. (M)
- [ ] Add/update documentation for operators and integrators (contract, configs, runbooks). (S)

## Test Cases

### Happy Path

- **TC-001**: returns expected schema/outputs with required version fields
- **TC-002**: is deterministic for the same inputs under pinned versions/config
- **TC-003**: rejects invalid inputs with stable error code and remediation hint
- **TC-004**: enforces tenant scoping (no cross-tenant access)
- **TC-005**: returns correct auth errors (401 vs 403) per auth state
- **TC-006**: handles missing/optional inputs with documented defaults

### Error Cases

- **TC-007**: handles timeouts and dependency failures with safe fallback behavior
- **TC-008**: emits structured logs with correlation IDs and no sensitive payloads
- **TC-009**: emits metrics with safe tags (no PII / secrets)
- **TC-010**: handles concurrency safely (no races, consistent status transitions)
- **TC-011**: handles boundary values (large payloads, long strings, extreme numeric values)
- **TC-012**: handles special characters and unicode safely in text fields
- **TC-013**: handles malformed JSON / invalid content types correctly (if applicable)
- **TC-014**: maintains backward compatibility within the versioned contract (additive changes)

### Edge Cases

- **TC-015**: prevents injection via validation and parameterized queries
- **TC-016**: does not leak secrets via error messages, logs, or exports
- **TC-017**: supports replay/regression testing via fixtures under pinned versions
- **TC-018**: supports configuration rollbacks and reproducible investigations via version fields
- **TC-019**: behaves correctly under partial outages (degraded-but-safe behavior, no crashes)
- **TC-020**: enforces bounded resource usage (no unbounded memory/CPU growth) under stress

### Non-Functional

- **TC-021**: ensures outputs are bounded in size (arrays truncated and noted per contract)
- **TC-022**: ensures enums use documented values only (no unexpected free-text)
- **TC-023**: ensures timestamps/ids vary without affecting substantive determinism

### Security / Abuse

- **TC-024**: ensures retention/redaction policies are enforced where applicable
- **TC-025**: ensures audit logs are emitted for security-sensitive actions where applicable

## Implementation Notes

- Keep outputs deterministic for the same inputs under the same versions/config.
- Prefer explicit applicability/"not applicable" semantics over silent omission.
- Use stable error codes and avoid leaking sensitive internal details.

## Related Stories

- Blocks: None
- Blocked By: US-1
- Related: See `test-matrix.md` and the feature spec.
