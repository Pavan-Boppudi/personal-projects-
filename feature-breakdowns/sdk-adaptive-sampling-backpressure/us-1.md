# US-1: Monitor queue/payload/CPU pressure signals

**Feature**: SDK Adaptive Sampling & Backpressure Controller
**Size**: M
**Phase**: MVP
**Dependencies**: Transport + Diagnostics

## Description

As an SDK maintainer, I want a controller that monitors queue pressure, payload size pressure, and CPU pressure signals, so the SDK can react before performance degrades or queues grow unbounded.

## Acceptance Criteria

- [ ] Reads queue utilization (% bytes used) and oldest queued age from transport
- [ ] Reads estimated payload byte size from payload builder
- [ ] Tracks CPU pressure via longtask counts (when supported) and measured handler/probe timings
- [ ] Emits diagnostics counters for pressure events

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Define pressure signal interfaces (S)
  - Queue: bytes_used/max_bytes, oldest_age_ms
  - Payload: estimated_bytes/max_batch_bytes
  - CPU: longtask aggregates (optional), handler timing samples

- [ ] Implement periodic evaluation loop (S)
  - Run on interval (e.g., every 1s) or event-driven hooks
  - Ensure loop is lightweight and can be disabled

- [ ] Integrate with diagnostics counters (S)
  - `controller.evaluations`
  - `controller.pressure_events.queue_high`
  - `controller.pressure_events.payload_high`
  - `controller.pressure_events.cpu_high`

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

- **TC-001**: Queue utilization >80% triggers queue_high event
- **TC-002**: Estimated payload > max_batch_bytes triggers payload_high event
- **TC-003**: Longtask count increases triggers cpu_high event (when supported)

### Error Cases

- **TC-010**: Missing metrics provider => controller disables that signal path and continues safely

### Performance Tests

- **TC-030**: Controller evaluation loop adds negligible overhead (<1ms per evaluation)

### Additional Coverage (Audit)

- **TC-EX-001**: US-1: Monitor queue/payload/CPU pressure signals works in default configuration without errors.
- **TC-EX-002**: US-1: Monitor queue/payload/CPU pressure signals works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-1: Monitor queue/payload/CPU pressure signals produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-1: Monitor queue/payload/CPU pressure signals throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-1: Monitor queue/payload/CPU pressure signals stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-1: Monitor queue/payload/CPU pressure signals (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-1: Monitor queue/payload/CPU pressure signals degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-1: Monitor queue/payload/CPU pressure signals degraded-mode reason codes are stable and documented.
- **TC-EX-062**: US-1: Monitor queue/payload/CPU pressure signals degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Prefer event-driven hooks where possible (e.g., when queue stats change) to avoid constant polling.
