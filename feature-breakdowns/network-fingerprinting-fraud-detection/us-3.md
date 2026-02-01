# US-3: Resource Timing aggregate summary (no URLs)

**Feature**: Network Telemetry Data Collection
**Size**: M
**Phase**: MVP
**Dependencies**: US-1

## Description

As a risk engine, I want an aggregate summary of Resource Timing metrics (DNS/connect/TTFB/response) without collecting per-resource URLs, so the backend can understand “page network conditions” while preserving privacy.

## Acceptance Criteria

- [ ] When Resource Timing APIs are available and permitted:
  - Compute aggregate summary without URLs:
    - count
    - dns/connect/ttfb/response p50 (optionally p90)
- [ ] Default: same-origin resources only (configurable)
- [ ] Cap sample size (e.g., last N=50 entries) and time budget (<=2ms)
- [ ] If blocked/unavailable, omit summary and record missing signal reason

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Implement `ResourceTimingSummary` aggregator (M)
  - Pull `performance.getEntriesByType('resource')`
  - Filter same-origin by default (no collection of names)
  - Compute derived timings: dns = domainLookupEnd - domainLookupStart, etc.

- [ ] Implement bounded sampling and time budget (S)
  - Sample last N entries
  - Abort computation when time budget exceeded; record `TIMEOUT` reason

- [ ] Add wire mapping under `telemetry.network.signals.resource_timing_summary` (S)

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.
- [ ] **Cross-browser validation** (S) - Verify behavior on Chrome/Firefox/Safari and record known quirks.
- [ ] **Telemetry/schema validation** (S) - Ensure output conforms to schema and stays within byte budgets.

## Test Cases

### Happy Path

- **TC-001**: Resource timing present => summary count and p50 fields populated
- **TC-002**: Same-origin filter reduces count appropriately
- **TC-003**: Cross-origin entries present => excluded by default
- **TC-004**: p50 computed correctly for known synthetic timings

### Error Cases

- **TC-010**: performance.getEntriesByType throws => no crash; missing_signals reason THREW
- **TC-011**: Resource Timing empty => summary omitted or count=0 (consistent policy)

### Edge Cases

- **TC-020**: N entries > cap => only last N used
- **TC-021**: Some entries missing timing fields => skipped safely
- **TC-022**: Time budget exceeded => computation aborts; missing_signals includes TIMEOUT
- **TC-023**: Same-origin filtering disabled explicitly => still must not collect URLs; summary only

### Performance Tests

- **TC-030**: Summary computation stays within 2ms budget under N=50 in harness

### Security/Privacy Tests

- **TC-040**: No per-resource URLs/paths/query strings appear anywhere in payload
- **TC-041**: Summary contains only numeric aggregates and counts

### Cross-Browser Tests

- **TC-050**: Browsers with restricted resource timing (privacy modes) => missing_signals recorded, no crash

### Additional Coverage (Audit)

- **TC-EX-001**: US-3: Resource Timing aggregate summary (no URLs) works in default configuration without errors.
- **TC-EX-002**: US-3: Resource Timing aggregate summary (no URLs) works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-3: Resource Timing aggregate summary (no URLs) produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-3: Resource Timing aggregate summary (no URLs) throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-3: Resource Timing aggregate summary (no URLs) stays within budgets (no long tasks attributable to SDK).

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Treat this as “network quality aggregate,” not as a fingerprinting primitive.
