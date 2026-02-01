# US-9: Multi-tab coordination integration for pressure

**Feature**: SDK Adaptive Sampling & Backpressure Controller
**Size**: M
**Phase**: V2
**Dependencies**: Multi-tab

## Description

As an SDK maintainer, I want pressure control decisions to be coordinated across tabs when multi-tab coordination is enabled so tabs do not fight each other (oscillating sampling/pacing) and the origin-level transport work stays bounded.

## Acceptance Criteria

- [ ] Leader tab computes recommended pressure actions (tier downgrade, send pacing) and shares them with followers via the coordination channel.
- [ ] Followers apply leader recommendations within bounded time and do not concurrently apply conflicting global actions.
- [ ] Local, per-tab actions (e.g., buffer caps) remain allowed but are still reported honestly via dropped counters.
- [ ] If coordination is unavailable, each tab runs its own controller and records diagnostics indicating non-coordinated mode.

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Shared Signals

- [ ] **Define pressure broadcast message** (S) - `{recommended_send_interval_ms, recommended_tier, recommended_mouse_hz, reasons, expires_at_ms}`.
- [ ] **Leader publishes periodically** (S) - Throttled, bounded updates.

### Follower Application

- [ ] **Apply recommendations** (M) - Clamp to local safe bounds; do not raise tier or increase invasiveness.
- [ ] **Expiration handling** (S) - Ignore stale recommendations; fall back to local controller if leader absent.

### Conflict Avoidance

- [ ] **Single source of global truth** (S) - When follower mode, do not run global pacing changes locally unless configured.

### Diagnostics

- [ ] **Fields** (S) - `controller.pressure_source = local|leader`, `controller.last_leader_recommendation_at`.

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Coordinated Mode

- **TC-001**: 3 tabs, coordination enabled; leader publishes pacing; followers apply and report `pressure_source=leader`.
- **TC-002**: Leader changes recommendation; followers update without oscillation.

### Leader Loss

- **TC-010**: Leader closes; followers stop applying stale recommendations and fall back to local controller.

### Fallback

- **TC-020**: Coordination unavailable; each tab runs local controller and records `pressure_source=local`.

### Additional Coverage (Audit)

- **TC-EX-001**: US-9: Multi-tab coordination integration for pressure works in default configuration without errors.
- **TC-EX-002**: US-9: Multi-tab coordination integration for pressure works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-9: Multi-tab coordination integration for pressure produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-9: Multi-tab coordination integration for pressure throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-9: Multi-tab coordination integration for pressure stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-9: Multi-tab coordination integration for pressure (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-9: Multi-tab coordination integration for pressure degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-9: Multi-tab coordination integration for pressure degraded-mode reason codes are stable and documented.
- **TC-EX-062**: US-9: Multi-tab coordination integration for pressure degraded-mode reason codes are stable and documented.
- **TC-EX-063**: US-9: Multi-tab coordination integration for pressure degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Multi-tab pressure coordination is about consistency and stability, not perfect global optimization; keep it best-effort and auditable.
