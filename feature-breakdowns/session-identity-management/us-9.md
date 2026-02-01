# US-9: Optional multi-tab device id assist

**Feature**: Session & Identity Management
**Size**: M
**Phase**: V1
**Dependencies**: US-2

## Description

As a developer, I want optional multi-tab coordination to help tabs without storage access obtain a stable `device_id` from a tab that has storage access, improving correlation without sharing user identity.

## Acceptance Criteria

- [ ] When multi-tab coordination enabled and BroadcastChannel available, tabs can share device_id best-effort
- [ ] Only device_id is shared; identity.user is never shared automatically
- [ ] Tabs remain safe when BroadcastChannel/storage events unavailable (no crash)
- [ ] Sharing is opt-in and visible in diagnostics

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Add device_id broadcast message protocol (S)
  - Versioned message envelope with strict schema validation
  - Channel name namespaced by app_id to avoid cross-app collisions
- [ ] Implement sender behavior (S)
  - Leader tab or any tab with storage publishes device_id periodically or on request

- [ ] Implement receiver behavior (M)
  - Tab without storage listens and adopts device_id if it has none
  - Record diagnostic “device_id_shared”
  - Ignore unknown/invalid messages safely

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
- [ ] **Lifecycle cleanup** (S) - Close BroadcastChannel and timers on destroy/reset to avoid leaks.

## Test Cases

- **TC-001**: tab A has localStorage; tab B blocked => B receives device_id via BroadcastChannel
- **TC-002**: user identity set in tab A is not shared to tab B automatically
- **TC-003**: BroadcastChannel missing => no crash; feature disabled gracefully
- **TC-004**: malformed/unknown BroadcastChannel messages are ignored safely
- **TC-005**: destroy/reset closes BroadcastChannel and stops timers

### Additional Coverage (Audit)

- **TC-EX-001**: US-9: Optional multi-tab device id assist works in default configuration without errors.
- **TC-EX-002**: US-9: Optional multi-tab device id assist works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-9: Optional multi-tab device id assist produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-9: Optional multi-tab device id assist throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-9: Optional multi-tab device id assist stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-9: Optional multi-tab device id assist (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-9: Optional multi-tab device id assist degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-9: Optional multi-tab device id assist degraded-mode reason codes are stable and documented.
- **TC-EX-062**: US-9: Optional multi-tab device id assist degraded-mode reason codes are stable and documented.
- **TC-EX-063**: US-9: Optional multi-tab device id assist degraded-mode reason codes are stable and documented.
- **TC-EX-064**: US-9: Optional multi-tab device id assist degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Device id sharing should be best-effort only; never block init waiting for cross-tab messages.
