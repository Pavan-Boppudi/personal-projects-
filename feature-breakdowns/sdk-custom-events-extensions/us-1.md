# US-1: `kbio.track()` API with allowlist-first policy

**Feature**: SDK Custom Events & Extensions
**Size**: M
**Phase**: MVP
**Dependencies**: Privacy gating

## Description

As a developer, I want `kbio.track(name, props?)` to attach first-party app events to telemetry, so risk scoring can incorporate application context (flow/step/feature flags) without capturing sensitive data.

## Acceptance Criteria

- [ ] `kbio.track(name, props?)` buffers a validated event
- [ ] Event names are bounded (<=64 chars; safe charset recommended)
- [ ] Props are shallow and bounded; nested objects/arrays dropped
- [ ] Allowlist-first policy is supported via `kbio.setEventAllowlist(...)`
- [ ] If consent required and not granted, events are not buffered

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Define wire event shape (S)
  - `{ name, ts_ms, props }` under `telemetry.app.events`

- [ ] Implement `AppEventManager.track()` (M)
  - Validate name and props
  - Buffer event in bounded ring buffer

- [ ] Implement allowlist config (S)
  - allowed_event_names
  - allowed_prop_keys
  - Drop disallowed keys when allowlist is configured

- [ ] Integrate with privacy gating (S)
  - If consent denied/unknown (when required), drop event and increment counter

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

### Happy Path

- **TC-001**: track buffers an event with name + props
- **TC-002**: setEventAllowlist drops disallowed prop keys
- **TC-003**: Props nested object is dropped; primitives preserved

### Error Cases

- **TC-010**: Name too long => event dropped; diagnostic counter increments
- **TC-011**: Props value too long => value dropped or event dropped per policy (documented)

### Privacy/Security Tests

- **TC-040**: Consent required but not granted => track does not buffer and increments dropped counter

### Additional Coverage (Audit)

- **TC-EX-001**: US-1: `kbio.track()` API with allowlist-first policy works in default configuration without errors.
- **TC-EX-002**: US-1: `kbio.track()` API with allowlist-first policy works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-1: `kbio.track()` API with allowlist-first policy produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-1: `kbio.track()` API with allowlist-first policy throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-1: `kbio.track()` API with allowlist-first policy stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-1: `kbio.track()` API with allowlist-first policy (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-1: `kbio.track()` API with allowlist-first policy degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-1: `kbio.track()` API with allowlist-first policy degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Prefer dropping unsafe parts (keys/values) rather than failing the whole event when possible, but never allow sensitive keys.
