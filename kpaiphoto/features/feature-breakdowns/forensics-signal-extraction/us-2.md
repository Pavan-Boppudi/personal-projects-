# US-2: I want signals to remain stable across typical customer upload transformations

**Feature**: Forensics Signal Extraction (Metadata + Pixel)
**Feature ID**: forensics-signal-extraction
**Size**: M
**Phase**: MVP
**Dependencies**: None

## Description

As a risk manager, I want signals to remain stable across typical customer upload transformations.

## Acceptance Criteria

- [ ] Signal extraction produces a stable schema (signal names and semantics versioned).
- [ ] Each signal provides: `name`, `score`, `strength`, and `notes` suitable for evidence reporting.
- [ ] Signal extraction completes within the latency budget (or supports progressive/async completion).
- [ ] Supports: a set of signal scores (0..1) with notes
- [ ] Supports: optional per-pixel/region **evidence maps** for certain detectors (usable for exact edited-region marking)
- [ ] Signals/outputs remain stable under common transformations (resave/resize/crop/screenshot) with graceful degradation.
- [ ] Behavior is tenant-scoped and workflow-scoped where applicable.
- [ ] Errors are surfaced with stable error codes and remediation hints.

## Technical Tasks

- [ ] Define a transformation suite (resave/resize/crop/screenshot) and expected invariants. (S)
- [ ] Implement quality flags and confidence degradation rules for low-quality/laundered inputs. (M)
- [ ] Add regression fixtures ensuring transformations do not cause overconfident outputs. (M)
- [ ] Define/confirm public and internal contracts (schema/versioning). (XS)
- [ ] Implement deterministic versioning for outputs and important decisions. (S)
- [ ] Add structured logging with correlation IDs (request/analysis/case). (S)
- [ ] Add unit tests for validation and deterministic behavior. (S)
- [ ] Add integration tests for end-to-end behavior and key failure modes. (M)
- [ ] Add/update documentation for operators and integrators (contract, configs, runbooks). (S)

## Test Cases

### Happy Path

- **TC-001**: remains stable under transformation: PNG inputs without JPEG structure
- **TC-002**: returns expected schema/outputs with required version fields
- **TC-003**: is deterministic for the same inputs under pinned versions/config
- **TC-004**: rejects invalid inputs with stable error code and remediation hint
- **TC-005**: applies rate limits and returns 429 with retry guidance
- **TC-006**: supports retries/idempotency without duplicating side effects (where applicable)

### Error Cases

- **TC-007**: enforces tenant scoping (no cross-tenant access)
- **TC-008**: returns correct auth errors (401 vs 403) per auth state
- **TC-009**: handles missing/optional inputs with documented defaults
- **TC-010**: handles timeouts and dependency failures with safe fallback behavior
- **TC-011**: emits structured logs with correlation IDs and no sensitive payloads
- **TC-012**: emits metrics with safe tags (no PII / secrets)
- **TC-013**: handles concurrency safely (no races, consistent status transitions)
- **TC-014**: handles boundary values (large payloads, long strings, extreme numeric values)

### Edge Cases

- **TC-015**: handles special characters and unicode safely in text fields
- **TC-016**: handles malformed JSON / invalid content types correctly (if applicable)
- **TC-017**: maintains backward compatibility within the versioned contract (additive changes)
- **TC-018**: prevents injection via validation and parameterized queries
- **TC-019**: does not leak secrets via error messages, logs, or exports
- **TC-020**: supports replay/regression testing via fixtures under pinned versions

### Non-Functional

- **TC-021**: supports configuration rollbacks and reproducible investigations via version fields
- **TC-022**: behaves correctly under partial outages (degraded-but-safe behavior, no crashes)
- **TC-023**: enforces bounded resource usage (no unbounded memory/CPU growth) under stress

### Security / Abuse

- **TC-024**: ensures outputs are bounded in size (arrays truncated and noted per contract)
- **TC-025**: ensures enums use documented values only (no unexpected free-text)

## Implementation Notes

- Keep outputs deterministic for the same inputs under the same versions/config.
- Prefer explicit applicability/"not applicable" semantics over silent omission.
- Use stable error codes and avoid leaking sensitive internal details.

## Related Stories

- Blocks: None
- Blocked By: None
- Related: See `test-matrix.md` and the feature spec.
