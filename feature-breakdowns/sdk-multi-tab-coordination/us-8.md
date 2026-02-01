# US-8: Diagnostics for multi-tab state

**Feature**: SDK Multi-Tab Coordination
**Size**: S
**Phase**: V1
**Dependencies**: Diagnostics

## Description

As a developer, I want diagnostics that clearly explain multi-tab behavior (leader/follower role, channel type, lease expiry, elections) so I can validate coordination in staging and so backend systems can interpret possible duplication.

## Acceptance Criteria

- [ ] Diagnostics surface includes a stable `multitab` section with:
  - `enabled` boolean
  - `role` (`leader|follower|none`)
  - `channel` (`broadcast_channel|storage_event|none`)
  - `lease_expires_at_ms` (or null)
  - `last_role_change_at` (ISO time or ms)
  - bounded counters (elections, renewals, errors)
- [ ] Diagnostics are privacy-safe: no device_id/user ids, no tab URLs, no DOM content.
- [ ] Diagnostics never throw; in failure cases they return best-effort partial info plus reason codes.

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).
- [ ] Configuration is validated and invalid values are rejected/clamped deterministically.

## Technical Tasks

### Data Model

- [ ] **Define `MultiTabDiagnostics`** (S) - Typed structure included in `kbio.getDiagnostics()`.
- [ ] **Update on state changes** (S) - Role changes, channel selection, errors update diagnostics.

### Counters & Reasons

- [ ] **Counters** (S) - `elections`, `lease_renewals`, `lease_conflicts`, `fallback_used`.
- [ ] **Reason codes** (S) - `BROADCAST_CHANNEL_UNAVAILABLE`, `STORAGE_BLOCKED`, `MULTITAB_DISABLED_BY_CONFIG`.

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

### Presence & Accuracy

- **TC-001**: Coordination enabled; verify diagnostics show `enabled=true` and correct `role`.
- **TC-002**: Channel selection reflects actual path (broadcast vs storage vs none).
- **TC-003**: Leadership change updates `last_role_change_at`.

### Privacy

- **TC-010**: Verify diagnostics contains no ids (device_id/session_id/user hashes) and no URL strings.

### Robustness

- **TC-020**: Coordination disabled; verify diagnostics returns `enabled=false` and reason code.

### Additional Coverage (Audit)

- **TC-EX-001**: US-8: Diagnostics for multi-tab state works in default configuration without errors.
- **TC-EX-002**: US-8: Diagnostics for multi-tab state works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-8: Diagnostics for multi-tab state produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-8: Diagnostics for multi-tab state throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-8: Diagnostics for multi-tab state stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-8: Diagnostics for multi-tab state (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-8: Diagnostics for multi-tab state degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-8: Diagnostics for multi-tab state degraded-mode reason codes are stable and documented.
- **TC-EX-062**: US-8: Diagnostics for multi-tab state degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Diagnostics is the integration affordance: make it easy for developers to confirm “which tab is leader and why”.
