# US-7: Prevent duplicate timers/listeners

**Feature**: SDK Multi-Tab Coordination
**Size**: M
**Phase**: V1
**Dependencies**: Transport

## Description

As an SDK maintainer, I want strict idempotency for timers and listeners within each tab so re-initialization (SPA hot reloads, repeated init calls, BFCache restores) never results in duplicate flush loops, duplicate storage listeners, or multiple BroadcastChannel instances.

## Acceptance Criteria

- [ ] Coordinator initialization is idempotent: calling `initialize()` multiple times does not add duplicate listeners/timers.
- [ ] Coordinator teardown stops all timers, closes BroadcastChannel, and removes event listeners.
- [ ] Leadership transitions start/stop leader-only loops exactly once.
- [ ] Any duplicate attempts are detected and recorded as diagnostics (debug) rather than silently accumulating.

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Singletons & Guards

- [ ] **Implement init guard** (S) - Track `initialized` state and return early if already initialized.
- [ ] **Implement teardown guard** (S) - Teardown is safe to call multiple times.
- [ ] **Track active timers** (S) - Keep handles for lease renew interval, election timers, and leader flush loop.

### Listener Management

- [ ] **BroadcastChannel lifecycle** (S) - Create once, close on teardown, recreate on reinit if needed.
- [ ] **storage/visibility/pagehide listeners** (S) - Attach once, detach on teardown.

### Transport Loop Integration

- [ ] **Start/stop flush loop on leadership change** (M) - Single-flight start; ensure stop cancels pending work.
- [ ] **Avoid overlapping flush runs** (S) - Prevent concurrent background flush tasks.

### Diagnostics

- [ ] **Counters** (S) - `multitab.init_calls`, `multitab.init_noops`, `multitab.teardown_calls`, `multitab.duplicate_timer_prevented`.

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Idempotency

- **TC-001**: Call coordinator init twice; verify only one set of timers/listeners exists and diagnostics increments `init_noops`.
- **TC-002**: Teardown then re-init; verify old timers/listeners are removed and new ones start cleanly.

### Leadership Transitions

- **TC-010**: Leader → follower transition; verify leader flush loop stops exactly once.
- **TC-011**: Follower → leader transition; verify leader flush loop starts exactly once.

### Robustness

- **TC-020**: Throwing callback in storage listener; verify it is caught and does not break coordinator.

### Additional Coverage (Audit)

- **TC-EX-001**: US-7: Prevent duplicate timers/listeners works in default configuration without errors.
- **TC-EX-002**: US-7: Prevent duplicate timers/listeners works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-7: Prevent duplicate timers/listeners produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-7: Prevent duplicate timers/listeners throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-7: Prevent duplicate timers/listeners stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-7: Prevent duplicate timers/listeners (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-7: Prevent duplicate timers/listeners degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-7: Prevent duplicate timers/listeners degraded-mode reason codes are stable and documented.
- **TC-EX-062**: US-7: Prevent duplicate timers/listeners degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Duplicate timers are a common real-world failure mode in SPAs; treat prevention as a core requirement, not a nice-to-have.
