# US-6: Leader backoff on hidden tabs

**Feature**: SDK Multi-Tab Coordination
**Size**: S
**Phase**: V1
**Dependencies**: US-1

## Description

As a performance-minded integrator, I want leadership to prefer visible tabs so background/hidden tabs do not keep draining queues or running timers unnecessarily, improving reliability (timers throttling) and reducing wasted work.

## Acceptance Criteria

- [ ] Hidden tabs avoid claiming leadership when a visible tab is present (best-effort).
- [ ] When the leader tab becomes hidden, it either:
  - relinquishes leadership (preferred), or
  - reduces lease renew frequency and flush cadence (configurable)
- [ ] Visibility changes do not cause leader thrash (use hysteresis / debounce).
- [ ] Diagnostics clearly indicate whether visibility preference is enabled and current visibility state.

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Visibility Tracking

- [ ] **Track `document.visibilityState`** (S) - Subscribe to `visibilitychange`.
- [ ] **Add hysteresis** (S) - Delay leadership change by N ms to avoid thrash on rapid switches.

### Leader Behavior

- [ ] **Relinquish on hidden (policy)** (S) - If configured, leader releases lease on hidden.
- [ ] **Backoff cadence** (S) - If not relinquishing, increase renewal interval and flush interval when hidden.

### Follower Behavior

- [ ] **Prefer visible election** (S) - Visible tabs attempt claim earlier; hidden tabs use longer jitter.

### Diagnostics

- [ ] **Fields** (S) - `multitab.visibility_state`, `multitab.visibility_preference_enabled`, `multitab.last_visibility_change_at`.

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Visibility Preference

- **TC-001**: Open two tabs; keep Tab A visible and Tab B hidden; verify Tab A becomes leader.
- **TC-002**: Hidden Tab B attempts election; verify it does not steal leadership while Tab A is visible.

### Transitions

- **TC-010**: Leader becomes hidden; verify relinquish/backoff policy triggers.
- **TC-011**: Visible follower becomes visible after leader hidden; verify leadership transfers within bounded time.

### Thrash Prevention

- **TC-020**: Rapid visibility toggles; verify leadership does not flip-flop excessively (hysteresis works).

### Additional Coverage (Audit)

- **TC-EX-001**: US-6: Leader backoff on hidden tabs works in default configuration without errors.
- **TC-EX-002**: US-6: Leader backoff on hidden tabs works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-6: Leader backoff on hidden tabs produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-6: Leader backoff on hidden tabs throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-6: Leader backoff on hidden tabs stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-6: Leader backoff on hidden tabs (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-6: Leader backoff on hidden tabs degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-6: Leader backoff on hidden tabs degraded-mode reason codes are stable and documented.
- **TC-EX-062**: US-6: Leader backoff on hidden tabs degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Hidden-tab leadership is both inefficient and unreliable due to browser timer throttling; prefer visible leaders when possible.
