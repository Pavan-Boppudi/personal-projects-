# US-9: BFCache lifecycle hardening for coordination

**Feature**: SDK Multi-Tab Coordination
**Size**: M
**Phase**: V2
**Dependencies**: Cross-browser

## Description

As an SDK maintainer, I need coordination to behave correctly with BFCache (back/forward cache) so restoring a page does not create duplicate timers, stale leadership state, or multiple leaders, especially on Safari where BFCache is common.

## Acceptance Criteria

- [ ] On `pagehide`, coordinator stops leader-only work and releases lease best-effort.
- [ ] On `pageshow` with `persisted=true`, coordinator:
  - re-checks coordination channel availability
  - revalidates or reclaims lease using fresh timers
  - ensures only one flush loop is active
- [ ] BFCache restores do not cause duplicated event listeners or BroadcastChannel instances.
- [ ] Diagnostics reflect BFCache restore events and any re-election actions.

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Lifecycle Hooks

- [ ] **Handle `pagehide`** (S) - Stop timers and attempt lease release.
- [ ] **Handle `pageshow`** (M) - If `persisted=true`, run re-init sequence: stop any lingering timers, then re-elect leader.

### Timer/Listener Safety

- [ ] **Centralize timer ownership** (S) - All timers registered through a single tracker that can cancel everything on lifecycle events.
- [ ] **Ensure channel re-init** (S) - Close and recreate BroadcastChannel if needed on restore.

### Diagnostics

- [ ] **Counters** (S) - `multitab.bfcache_restore`, `multitab.bfcache_reinit`, `multitab.bfcache_duplicate_prevented`.

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### BFCache

- **TC-001**: Navigate away then back (BFCache restore); verify only one leader exists and only one flush loop runs.
- **TC-002**: After restore, verify lease is revalidated and leadership status is correct.
- **TC-003**: Verify no duplicate storage/visibility listeners exist after restore.

### Robustness

- **TC-010**: If lease release fails on pagehide, verify expiry-based recovery still prevents multiple leaders long-term.

### Additional Coverage (Audit)

- **TC-EX-001**: US-9: BFCache lifecycle hardening for coordination works in default configuration without errors.
- **TC-EX-002**: US-9: BFCache lifecycle hardening for coordination works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-9: BFCache lifecycle hardening for coordination produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-9: BFCache lifecycle hardening for coordination throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-9: BFCache lifecycle hardening for coordination stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-9: BFCache lifecycle hardening for coordination (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-9: BFCache lifecycle hardening for coordination degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-9: BFCache lifecycle hardening for coordination degraded-mode reason codes are stable and documented.
- **TC-EX-062**: US-9: BFCache lifecycle hardening for coordination degraded-mode reason codes are stable and documented.
- **TC-EX-063**: US-9: BFCache lifecycle hardening for coordination degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- BFCache restores preserve JS state; always assume timers/listeners may still be live and proactively reset coordinator state on restore.
