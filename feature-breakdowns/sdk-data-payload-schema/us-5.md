# US-5: Identity block integration

**Feature**: SDK Telemetry Payload Schema (Wire Format)
**Size**: S
**Phase**: MVP
**Dependencies**: Identity

## Description

As a backend scoring system, I need a consistent `identity` block containing device/session identifiers and optional user hashes (never raw PII) so telemetry can be grouped and deduped safely across time without leaking sensitive identifiers.

## Acceptance Criteria

- [ ] `identity.device_id` and `identity.session_id` are present on every payload.
- [ ] `identity.session_pulse` is present and increments monotonically per payload build within a session.
- [ ] `identity.user` is optional and, when present, contains only hashed identifiers:
  - `user_id_hash` and/or `user_handle_hash` in `sha256:`-prefixed hex format
- [ ] No raw user identifiers (email/username) appear anywhere in the payload.
- [ ] Identity values are stable and deterministic for a given session (no random re-generation mid-session unless reset).

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Identity Provider Wiring

- [ ] **Integrate device_id/session_id generator** (S) - Deterministic per device/session; stored in memory and/or durable storage per policy.
- [ ] **Implement session_pulse counter** (S) - Increment on payload build; reset on new session.

### User Hash Contract

- [ ] **Accept hashed identifiers from integrator** (S) - Prefer HMAC from server; accept SHA-256 if necessary.
- [ ] **Validate hash format** (S) - Enforce `sha256:` prefix and expected hex length; reject invalid values.
- [ ] **Omit `identity.user` when unset** (XS) - Keep payload minimal pre-login.

### Privacy Guardrails

- [ ] **Prohibit cleartext user values** (S) - Explicit denylist for `email`, `username`, etc., at API boundary.
- [ ] **Diagnostics** (S) - Track `identity.user_set` boolean only (no values).

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Required Identity

- **TC-001**: Payload always includes `device_id`, `session_id`, `session_pulse`.
- **TC-002**: `session_pulse` increments with each payload build.

### Optional User Hashes

- **TC-010**: No user set; verify `identity.user` omitted.
- **TC-011**: Set valid `sha256:` hash; verify included.
- **TC-012**: Set invalid hash format; verify rejected and reason code recorded.

### Privacy

- **TC-020**: Attempt to pass raw email/username into identify API; verify it is rejected and never serialized.

### Additional Coverage (Audit)

- **TC-EX-001**: US-5: Identity block integration works in default configuration without errors.
- **TC-EX-002**: US-5: Identity block integration works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-5: Identity block integration produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-5: Identity block integration throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-5: Identity block integration stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-5: Identity block integration (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-5: Identity block integration degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-5: Identity block integration degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Identity is the primary grouping key for backend ML; keep it stable, minimal, and strictly non-PII.
