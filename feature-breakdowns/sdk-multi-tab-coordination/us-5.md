# US-5: Storage-event lease fallback hardening

**Feature**: SDK Multi-Tab Coordination
**Size**: S
**Phase**: V1
**Dependencies**: US-1

## Description

As an SDK maintainer, I want the storage-event fallback path to be robust so leader election remains stable when BroadcastChannel is unavailable, without thrashing localStorage or crashing in privacy-restricted environments.

## Acceptance Criteria

- [ ] When BroadcastChannel is unavailable, coordinator can use a localStorage lease key plus `storage` events to coordinate leadership.
- [ ] Writes are debounced/throttled to avoid excessive storage churn.
- [ ] Quota errors, blocked storage, and `SecurityError` are handled gracefully (coordination disabled, not crashed).
- [ ] Lease updates are deterministic and include expiry timestamps to allow recovery after crashes.
- [ ] Fallback path emits diagnostics that clearly indicate storage-based coordination is active (or why it is disabled).

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Lease Key Format

- [ ] **Define lease key** (XS) - e.g., `kbio_leader_lease_v1`.
- [ ] **Define lease value** (S) - JSON with `holder_instance_id`, `expires_at_ms`, `updated_at_ms`.

### Storage Writes (Debounced)

- [ ] **Debounce renewals** (S) - Renewal cadence with jitter; avoid writes more often than N ms.
- [ ] **Single-flight writes** (S) - Prevent concurrent renew attempts.

### Storage Events Listener

- [ ] **Listen to `window.storage`** (S) - React to lease updates from other tabs.
- [ ] **Handle self-events** (XS) - Ignore storage events originating from same tab if needed.

### Error Handling

- [ ] **Catch `QuotaExceededError`** (S) - Disable fallback or reduce write frequency; record reason.
- [ ] **Catch `SecurityError` / blocked storage** (S) - Disable fallback and record reason.

### Diagnostics

- [ ] **Counters** (S) - `multitab.storage_lease_writes`, `multitab.storage_events_seen`, `multitab.storage_errors`.
- [ ] **Reason codes** (S) - `STORAGE_BLOCKED`, `STORAGE_QUOTA`, `STORAGE_EVENT_UNAVAILABLE`.

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Happy Path

- **TC-001**: BroadcastChannel unavailable; two tabs elect a single leader via localStorage lease within bounded time.
- **TC-002**: Leader closes; lease expires; follower becomes leader.

### Error Handling

- **TC-010**: localStorage blocked; verify fallback disables and diagnostics reason `STORAGE_BLOCKED`.
- **TC-011**: Quota exceeded on write; verify fallback disables or backs off and records `STORAGE_QUOTA`.

### Performance

- **TC-020**: Under rapid tab switching, verify writes remain debounced (no write storm).

### Additional Coverage (Audit)

- **TC-EX-001**: US-5: Storage-event lease fallback hardening works in default configuration without errors.
- **TC-EX-002**: US-5: Storage-event lease fallback hardening works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-5: Storage-event lease fallback hardening produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-5: Storage-event lease fallback hardening throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-5: Storage-event lease fallback hardening stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-5: Storage-event lease fallback hardening (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-5: Storage-event lease fallback hardening degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-5: Storage-event lease fallback hardening degraded-mode reason codes are stable and documented.
- **TC-EX-062**: US-5: Storage-event lease fallback hardening degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Storage-event coordination is a fallback: keep it simple, conservative, and resilient to blocked storage.
