# US-4: Send pacing adjustments

**Feature**: SDK Adaptive Sampling & Backpressure Controller
**Size**: S
**Phase**: MVP
**Dependencies**: Transport

## Description

As an SDK maintainer, I need adaptive send pacing so that when the backend is failing or queues are under pressure, the SDK reduces send frequency (and/or applies backoff) to avoid wasting CPU/network and to keep the queue bounded, while reporting the pacing decisions explicitly.

## Acceptance Criteria

- [ ] Under backend failure conditions (timeouts/5xx/CORS) or high queue utilization, controller can increase `transport.send_interval_ms` (or equivalent) temporarily.
- [ ] Pacing uses deterministic, bounded backoff (e.g., exponential with jitter) and never grows unbounded.
- [ ] Pacing changes do not create duplicate timers or overlapping flush loops; they reconfigure the existing schedule safely.
- [ ] Pacing decisions are visible via diagnostics:
  - `controller.send_pacing_applied`
  - current `send_interval_ms_effective`
  - reason codes (`BACKEND_FAILURE`, `QUEUE_HIGH`, `PAYLOAD_HIGH`)
- [ ] Pacing never violates privacy policy (does not increase collection or bypass consent).

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Pacing Policy

- [ ] **Define pacing tiers** (S) - e.g., base interval, slow interval, max interval.
- [ ] **Define backoff algorithm** (S) - Exponential backoff with jitter; reset on success window.
- [ ] **Define triggers** (S) - transport failures, queue_high, oldest_age_high, payload_high.

### Transport Integration

- [ ] **Expose `setSendIntervalMs()`** (S) - Transport supports runtime interval changes safely.
- [ ] **Avoid timer duplication** (M) - Reconfigure existing interval/timer; ensure only one flush loop.
- [ ] **Single-flight flush** (S) - Prevent multiple in-flight flushes when interval changes.

### Diagnostics

- [ ] **Counters** (S) - `controller.pacing_changes`, `controller.pacing_backoff_steps`, `controller.pacing_resets`.
- [ ] **Fields** (S) - `send_interval_ms_effective`, `pacing_reason`.

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Pacing Applied

- **TC-001**: Simulate repeated 5xx failures; verify send interval increases stepwise and `pacing_reason=BACKEND_FAILURE`.
- **TC-002**: Simulate queue utilization > threshold; verify interval increases and `pacing_reason=QUEUE_HIGH`.

### Reset / Recovery

- **TC-010**: After N successful sends, verify interval resets to base per policy and `pacing_resets` increments.
- **TC-011**: Verify pacing does not oscillate rapidly (hysteresis).

### Timer Safety

- **TC-020**: Apply pacing changes repeatedly; verify only one transport timer is active and no overlapping flushes occur.

### Additional Coverage (Audit)

- **TC-EX-001**: US-4: Send pacing adjustments works in default configuration without errors.
- **TC-EX-002**: US-4: Send pacing adjustments works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-4: Send pacing adjustments produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-4: Send pacing adjustments throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-4: Send pacing adjustments stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-4: Send pacing adjustments (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-4: Send pacing adjustments degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-4: Send pacing adjustments degraded-mode reason codes are stable and documented.
- **TC-EX-062**: US-4: Send pacing adjustments degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Send pacing is a stability tool: slow down under failure rather than “spin” the network stack.
