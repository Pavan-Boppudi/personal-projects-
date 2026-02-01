# US-2: Measure endpoint RTT (first-party only)

**Feature**: Network Telemetry Data Collection
**Size**: M
**Phase**: MVP
**Dependencies**: US-1

## Description

As an SRE and risk engine, I want endpoint RTT measurements to the configured first-party telemetry endpoint so the backend can interpret latency-driven anomalies and the customer can diagnose delivery issues.

## Acceptance Criteria

- [ ] Endpoint RTT is measured using:
  - actual telemetry POST latency (preferred), or
  - optional explicit lightweight ping (only if enabled by config)
- [ ] RTT measurement never calls third-party endpoints
- [ ] RTT measurement is bounded (timeouts, rate limits) and never hammers the endpoint
- [ ] When measurement fails, missing_signals/reason codes recorded; no crash

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Implement RTT measurement via transport timings (M)
  - Track request start/end for real telemetry sends
  - Compute rolling p50/p90 RTT metrics (bounded window)

- [ ] Implement optional ping measurement (S)
  - Config-gated lightweight request (HEAD or minimal POST)
  - Rate limited (e.g., no more than once per 30s)
  - Short timeout (e.g., 2s)

- [ ] Wire mapping for `telemetry.network.signals.endpoint_rtt_ms` (S)
  - Use latest median value or last successful measurement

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

- **TC-001**: Telemetry send latency produces endpoint RTT value
- **TC-002**: Optional ping enabled measures RTT and updates value
- **TC-003**: RTT uses rolling median to reduce noise

### Error Cases

- **TC-010**: Endpoint request times out => RTT not updated; reason recorded; no crash
- **TC-011**: Endpoint returns 5xx => RTT recorded (latency measured) but send failure handled by transport
- **TC-012**: Endpoint unreachable (offline) => no RTT; transport retries; no hammering

### Edge Cases

- **TC-020**: Very slow RTT (>10s) => clamped/omitted per policy; diagnostic recorded
- **TC-021**: Ping disabled => RTT still derived from real sends only
- **TC-022**: Multiple concurrent sends => RTT measurement does not double-count overlapping timings
- **TC-023**: Backpressure high => RTT ping suppressed (controller integration)

### Performance Tests

- **TC-030**: RTT measurement adds negligible overhead (pure timestamp diff)

### Security/Privacy Tests

- **TC-040**: RTT measurement never uses third-party endpoints
- **TC-041**: RTT measurement does not include request/response bodies in diagnostics

### Cross-Browser Tests

- **TC-050**: Keepalive/beacon exit send path still provides best-effort RTT measurement where possible

### Additional Coverage (Audit)

- **TC-EX-001**: US-2: Measure endpoint RTT (first-party only) works in default configuration without errors.
- **TC-EX-002**: US-2: Measure endpoint RTT (first-party only) works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-2: Measure endpoint RTT (first-party only) produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-2: Measure endpoint RTT (first-party only) throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-2: Measure endpoint RTT (first-party only) stays within budgets (no long tasks attributable to SDK).

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Prefer “measure from real sends” to avoid adding additional endpoint load.
