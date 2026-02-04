# US-7: Stay within time and resource budgets

**Feature**: Replay Attack Detection and Image Fingerprinting (Reused Proof)
**Feature ID**: replay-attack-and-image-fingerprinting
**Size**: M
**Phase**: V2
**Dependencies**: US-1

## Description

As a platform owner, I want Replay Attack Detection and Image Fingerprinting (Reused Proof) to operate within bounded time and resource budgets so that it scales safely.

## Acceptance Criteria

- [ ] Matching is tenant-scoped by default.
- [ ] Similarity thresholds are configurable per workflow.
- [ ] Absence of matching does not reduce suspicion for tampering; it is a separate signal.
- [ ] Supports: Compute fingerprints:
- [ ] Supports: perceptual hash variants (pHash/aHash/dHash style)
- [ ] Bounded compute/time budgets are enforced; behavior on budget exceed is explicitly defined.
- [ ] Handles edge case: Attacker adds noise/watermark to evade (degrade gracefully).
- [ ] Errors are surfaced with stable error codes and remediation hints.

## Technical Tasks

- [ ] Define time/resource budgets and enforce bounded concurrency. (S)
- [ ] Implement graceful degradation on budget exceed (partial results + caveats) per policy. (M)
- [ ] Add performance tests for typical and worst-case inputs. (S)
- [ ] Implement model invocation wrapper with timeouts, fallbacks, and version reporting. (M)
- [ ] Define/confirm public and internal contracts (schema/versioning). (XS)
- [ ] Implement deterministic versioning for outputs and important decisions. (S)
- [ ] Add structured logging with correlation IDs (request/analysis/case). (S)
- [ ] Add unit tests for validation and deterministic behavior. (S)
- [ ] Add integration tests for end-to-end behavior and key failure modes. (M)
- [ ] Add/update documentation for operators and integrators (contract, configs, runbooks). (S)

## Test Cases

### Happy Path

- **TC-001**: handles edge case safely: Attacker adds noise/watermark to evade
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
- Blocked By: US-1
- Related: See `test-matrix.md` and the feature spec.
