# US-9: Diagnostics completeness for hardening signals

**Feature**: SDK Data Collection Hardening (Unbreakable Mode)
**Size**: S
**Phase**: V1
**Dependencies**: Diagnostics

## Description

As a customer and backend system, I need complete, privacy-safe diagnostics for hardening behaviors (suppression, drops, missing signals, retries, fallbacks) so degraded telemetry can be interpreted correctly and issues can be debugged without exposing sensitive data.

## Acceptance Criteria

- [ ] Every hardening mechanism has a corresponding diagnostic surface:
  - suppression counters + reasons (consent/redaction/password)
  - dropped counts (per module)
  - missing/blocked signals (capabilities + reasons)
  - transport retries/acks (idempotent delivery)
  - unload flush outcomes
  - multi-tab coordination role/fallback
- [ ] Diagnostics are bounded (no unbounded arrays; capped “recent errors” list).
- [ ] Diagnostics never include secrets or prohibited data (no payload bodies, no DOM strings, no typed content).
- [ ] Diagnostics can be retrieved locally via `getDiagnostics()` and (optionally) attached under the payload `diagnostics` block.

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Counter Catalog

- [ ] **Define canonical counter names** (S) - Stable snake_case keys for counters (align with payload schema).
- [ ] **Add module-level dropped counters** (S) - `integrity.dropped_counts.{keyboard,mouse,...}`.
- [ ] **Add suppression counters** (S) - `privacy.suppression.*` per reason.

### Error/Reason Tracking

- [ ] **Add bounded recent error ring** (S) - Store last N reason codes with timestamps (no raw messages by default).
- [ ] **Normalize reason codes** (S) - Use enumerable codes (`CONSENT_DENIED`, `UNAVAILABLE_OR_BLOCKED`, etc.).

### Surfaces

- [ ] **Implement `getDiagnostics()`** (S) - Returns counters, collector_status, last_error, and coordination role.
- [ ] **Optional payload attachment** (S) - Include `diagnostics` block when enabled (debug/staging), respecting size budget.

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Completeness

- **TC-001**: Force consent suppression; verify suppression counters increment and appear in `getDiagnostics()`.
- **TC-002**: Force buffer drops; verify dropped counts increment and appear in diagnostics/integrity.
- **TC-003**: Force missing capability (blocked API); verify `missing_signals` entries and reason codes present.
- **TC-004**: Force transport retries; verify retry counters increment and last error code updated.

### Boundedness

- **TC-010**: Generate 10,000 errors; verify diagnostics structures remain bounded and do not grow unbounded.

### Privacy

- **TC-020**: Verify `getDiagnostics()` and payload diagnostics never contain payload JSON, DOM selectors, or typed content.

### Additional Coverage (Audit)

- **TC-EX-001**: US-9: Diagnostics completeness for hardening signals works in default configuration without errors.
- **TC-EX-002**: US-9: Diagnostics completeness for hardening signals works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-9: Diagnostics completeness for hardening signals produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-9: Diagnostics completeness for hardening signals throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-9: Diagnostics completeness for hardening signals stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-9: Diagnostics completeness for hardening signals (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-9: Diagnostics completeness for hardening signals degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-9: Diagnostics completeness for hardening signals degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Diagnostics are part of the product contract: every degradation must be explicit and interpretable.
