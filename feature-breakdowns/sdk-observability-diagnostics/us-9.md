# US-9: Diagnostics export hooks

**Feature**: SDK Observability and Diagnostics
**Size**: S
**Phase**: V1
**Dependencies**: US-1

## Description

As a customer, I want a supported way to export diagnostics snapshots to my own logging/monitoring system so I can observe integration health in staging/production without scraping console logs.

## Acceptance Criteria

- [ ] Export is opt-in and rate-limited; it does not flood logs.
- [ ] Exported diagnostics are the same privacy-safe snapshot as `getDiagnostics()` (no payload bodies).
- [ ] Export hook failures (customer callback throws) do not break the SDK.
- [ ] Customers can either:
  - pull diagnostics periodically (their timer), or
  - register a callback for periodic export managed by SDK (optional)

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### API

- [ ] **Add `kbio.setDiagnosticsExporter(fn, options)`** (S) - Register callback; return unregister.
- [ ] **Options** (S) - interval_ms, max_calls_per_minute, include_recent_errors.

### Rate Limiting

- [ ] **Token bucket or fixed-window limiter** (M) - Prevent excessive exports.
- [ ] **Drop with counter** (S) - Track `diagnostics.export_dropped_rate_limit`.

### Safety

- [ ] **Safe callback invocation** (S) - try/catch around exporter; increment `diagnostics.exporter_errors`.

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Rate Limit

- **TC-001**: Export interval too small; verify limiter drops excess calls and increments drop counter.
- **TC-002**: Normal interval; verify exporter receives snapshots at expected cadence.

### Stability

- **TC-010**: Exported snapshot shape matches `getDiagnostics()` exactly (stable keys).

### Robustness

- **TC-020**: Exporter throws; verify SDK continues and increments `exporter_errors`.

### Privacy

- **TC-030**: Verify exported payload contains no api keys, no telemetry tuples, and no DOM strings.

### Additional Coverage (Audit)

- **TC-EX-001**: US-9: Diagnostics export hooks works in default configuration without errors.
- **TC-EX-002**: US-9: Diagnostics export hooks works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-9: Diagnostics export hooks produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-9: Diagnostics export hooks throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-9: Diagnostics export hooks stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-9: Diagnostics export hooks (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-9: Diagnostics export hooks degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-9: Diagnostics export hooks degraded-mode reason codes are stable and documented.
- **TC-EX-062**: US-9: Diagnostics export hooks degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Export hooks should be simple and safe: snapshot out, bounded cadence, no surprises.
