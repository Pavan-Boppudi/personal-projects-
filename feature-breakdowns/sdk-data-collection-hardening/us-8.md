# US-8: Multi-tab duplication prevention

**Feature**: SDK Data Collection Hardening (Unbreakable Mode)
**Size**: M
**Phase**: V1
**Dependencies**: Multi-tab

## Description

As a backend scoring system, I need to avoid duplicate delivery from multiple tabs that represent the same user session, so high-volume telemetry is not double-counted and delivery budgets are not wasted when users open multiple tabs.

## Acceptance Criteria

- [ ] When multi-tab coordination is enabled, at most one tab is responsible for transport flushing at a time (“leader”).
- [ ] Leadership is established via a deterministic mechanism (lease/heartbeat) and recovers when the leader tab closes or becomes inactive.
- [ ] Non-leader tabs either:
  - do not flush (preferred), and/or
  - reduce collection (optional) to avoid redundant data (configurable)
- [ ] If coordination APIs are unavailable (e.g., BroadcastChannel blocked), system falls back safely to single-tab behavior with explicit diagnostics.
- [ ] Role and coordination status are exposed in diagnostics so backend can interpret possible duplication.

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Leader Election (Best-Effort)

- [ ] **Implement leader election** (M) - Use BroadcastChannel if available; fallback to localStorage lease or no-op.
- [ ] **Lease + heartbeat** (M) - Leader renews lease periodically; followers observe expiration and re-elect.
- [ ] **Leader handoff** (S) - On `pagehide`/close, leader relinquishes lease where possible.

### Transport Coordination

- [ ] **Gate transport flush** (S) - Only leader executes send loop; followers enqueue locally but do not send (or drop) per policy.
- [ ] **Avoid payload_id collisions** (S) - Ensure each tab uses independent payload_id generation even if multiple send (fallback case).

### Diagnostics

- [ ] **Expose role** (S) - `multi_tab.role = leader|follower|unknown` and `multi_tab.coordination_available`.
- [ ] **Counters** (S) - `multi_tab.elections`, `multi_tab.leader_changes`, `multi_tab.fallback_used`.

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Leadership

- **TC-001**: Open 3 tabs; verify exactly one tab reports leader role and only leader sends payloads.
- **TC-002**: Close leader tab; verify a follower becomes leader within the lease timeout.
- **TC-003**: Background leader (hidden) and visible follower; verify policy-defined behavior (e.g., visible tab becomes leader).

### Fallback

- **TC-010**: BroadcastChannel blocked/unavailable; verify fallback behavior and `multi_tab.fallback_used=true`.

### Robustness

- **TC-020**: Lease renewal pauses (simulated); verify re-election occurs and no two leaders persist beyond tolerance.

### Additional Coverage (Audit)

- **TC-EX-001**: US-8: Multi-tab duplication prevention works in default configuration without errors.
- **TC-EX-002**: US-8: Multi-tab duplication prevention works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-8: Multi-tab duplication prevention produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-8: Multi-tab duplication prevention throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-8: Multi-tab duplication prevention stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-8: Multi-tab duplication prevention (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-8: Multi-tab duplication prevention degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-8: Multi-tab duplication prevention degraded-mode reason codes are stable and documented.
- **TC-EX-062**: US-8: Multi-tab duplication prevention degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Multi-tab coordination is best-effort; it must never introduce instability. When in doubt, fall back safely and report it.
