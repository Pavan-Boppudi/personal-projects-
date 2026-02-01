# US-1: Collect connection hints (Network Information API)

**Feature**: Network Telemetry Data Collection
**Size**: M
**Phase**: MVP
**Dependencies**: None

## Description

As a risk engine and SDK consumer, I want coarse, privacy-safe connection hints (when available) so backend systems can interpret timing-sensitive behavioral signals and delivery characteristics without invasive collection.

## Acceptance Criteria

- [ ] When `navigator.connection` (or vendor-prefixed variants) is available, collect:
  - `type` (if exposed)
  - `effective_type` (if exposed)
  - `rtt_ms` (if exposed)
  - `downlink_mbps` (if exposed)
  - `save_data` (if exposed)
- [ ] Values are best-effort only (no polyfills) and do not throw
- [ ] Invalid values are clamped or omitted (negative, NaN, Infinity)
- [ ] If API is missing/blocked, collector records `missing_signals` entry and continues
- [ ] Collection never triggers permission prompts

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Implement `ConnectionHints` reader (S)
  - Support `navigator.connection`, `navigator.mozConnection`, `navigator.webkitConnection` best-effort
  - Read only documented safe fields; do not access experimental/permissioned APIs

- [ ] Add value sanitization/clamping (S)
  - rtt_ms: integer >= 0
  - downlink_mbps: number >= 0
  - effective_type/type: validated against allowlisted strings (unknown => omit)

- [ ] Implement missing-signal reporting hook (S)
  - When connection API missing/unavailable/throws, record:
    - `missing_signals += { name: 'connection_api', reason: 'UNAVAILABLE_OR_BLOCKED' | 'THREW' }`

- [ ] Add wire mapping for `telemetry.network.signals.connection` (S)

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.
- [ ] **Cross-browser validation** (S) - Verify behavior on Chrome/Firefox/Safari and record known quirks.

## Test Cases

### Happy Path

- **TC-001**: Connection API present returns valid `effective_type` and `rtt_ms`
- **TC-002**: Connection API present returns `save_data=true`
- **TC-003**: Connection API present but `type` missing => omit `type` only
- **TC-004**: Connection API present but `downlink` missing => omit `downlink_mbps` only

### Error Cases

- **TC-010**: Connection API getter throws => no crash; `missing_signals` includes `THREW`
- **TC-011**: Connection API exists but is null => treated as unavailable; `missing_signals` recorded

### Edge Cases

- **TC-020**: rtt is negative => clamp to 0 or omit (policy documented and consistent)
- **TC-021**: rtt is NaN => omitted and diagnostic counter increments
- **TC-022**: downlink is Infinity => omitted
- **TC-023**: effectiveType is unknown string => omitted
- **TC-024**: vendor-prefixed connection present (moz/webkit) => read successfully

### Performance Tests

- **TC-030**: Connection hints collection completes in <1ms p95 in harness

### Security/Privacy Tests

- **TC-040**: Connection hints collection does not access permissioned APIs
- **TC-041**: No network requests are made as part of connection hints collection

### Cross-Browser Tests

- **TC-050**: Safari-like environment (no `navigator.connection`) => missing_signals recorded, no crash
- **TC-051**: Firefox-like environment (partial support) => best-effort fields collected

### Additional Coverage (Audit)

- **TC-EX-001**: US-1: Collect connection hints (Network Information API) works in default configuration without errors.
- **TC-EX-002**: US-1: Collect connection hints (Network Information API) works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-1: Collect connection hints (Network Information API) produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-1: Collect connection hints (Network Information API) throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Treat connection hints as optional “quality metadata,” not as a fingerprinting primitive.
