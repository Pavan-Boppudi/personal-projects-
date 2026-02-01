# US-5: Per-payload privacy audit record

**Feature**: Privacy, Consent, and Compliance Controls
**Size**: S
**Phase**: MVP
**Dependencies**: US-1, US-2

## Description

As a security engineer, I want every payload to include a minimal, non-sensitive privacy audit record describing consent state, tier, privacy signals, and suppression counters, so customers can prove “what was collected and why” without exposing raw telemetry.

## Acceptance Criteria

- [ ] Payload includes `privacy` block with:
  - `consent_state`, `consent_source`, `consent_updated_at`
  - `collection_tier`
  - `respect_privacy_signals`
  - `privacy_signals` (DNT/GPC)
  - `suppression` counters (keyboard/mouse suppressed counts, redacted elements seen)
- [ ] Audit record contains no secrets and no raw telemetry
- [ ] Audit record is available locally via diagnostics snapshot
- [ ] Audit record is generated per payload build (so it matches actual policy at send time)

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Implement `buildPrivacyAuditRecord()` in PrivacyManager (M)
  - Build object from current consent state/tier/signal flags/suppression counters

- [ ] Integrate audit record into payload builder (S)
  - Ensure attached to every payload, even minimal payloads

- [ ] Add counters plumbing (S)
  - Keyboard/mouse collectors increment suppression counters at capture-time

- [ ] Expose last audit snapshot via `getDiagnostics()` (S)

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

- **TC-001**: payload includes privacy.consent_state and privacy.collection_tier always
- **TC-002**: suppression counters increment and appear in privacy.suppression
- **TC-003**: privacy_signals included (dnt/gpc false by default)

### Error Cases

- **TC-010**: missing collector counters => audit record still produced with 0s (no crash)

### Edge Cases

- **TC-020**: consent toggles granted→denied => subsequent payload privacy record updates immediately
- **TC-021**: tier downgrade to minimal => privacy record reflects minimal tier

### Security/Privacy Tests

- **TC-040**: audit record never contains api_key, raw URLs with query strings, or raw event tuples

### Additional Coverage (Audit)

- **TC-EX-001**: US-5: Per-payload privacy audit record works in default configuration without errors.
- **TC-EX-002**: US-5: Per-payload privacy audit record works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-5: Per-payload privacy audit record produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-5: Per-payload privacy audit record throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-5: Per-payload privacy audit record stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-5: Per-payload privacy audit record (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-5: Per-payload privacy audit record degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- The audit record should be safe to log and safe to store.
