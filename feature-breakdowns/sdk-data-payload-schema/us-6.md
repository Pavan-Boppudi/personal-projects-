# US-6: Privacy + capabilities blocks integration

**Feature**: SDK Telemetry Payload Schema (Wire Format)
**Size**: M
**Phase**: MVP
**Dependencies**: Privacy + Cross-browser

## Description

As a backend engineer and privacy auditor, I need every payload to include `privacy` and `capabilities` blocks so I can (a) verify consent state and minimization tier, and (b) interpret missing signals due to blocked APIs or browser limitations without silent failure.

## Acceptance Criteria

- [ ] `privacy.consent_state` and `privacy.collection_tier` are always present (required fields).
- [ ] `privacy.respect_privacy_signals` is always present and, when enabled, includes `privacy_signals.dnt` and `privacy_signals.gpc` booleans.
- [ ] `privacy.suppression` includes bounded counters (by module) for suppressed capture; it must not include selectors or DOM text.
- [ ] `capabilities` includes a capability matrix (booleans) and, where applicable, a `reason` for blocked/missing APIs.
- [ ] Capabilities probing is safe-wrapped and time-bounded; failures surface as `missing_signals` entries with stable reason codes.

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Privacy Block

- [ ] **Build privacy snapshot** (M) - consent_state/source/updated_at (when available), collection_tier, privacy signals (DNT/GPC).
- [ ] **Integrate suppression counters** (S) - Module-level counters: `keyboard_suppressed_events`, `mouse_suppressed_windows`, etc.
- [ ] **Enforce required fields** (S) - Always populate `consent_state` and `collection_tier` even if “unknown”.

### Capabilities Block

- [ ] **Define capability matrix** (S) - browser/storage/graphics/audio/network/input booleans per schema.
- [ ] **Implement safe probes** (M) - Use safe wrappers + timeouts; record `UNAVAILABLE_OR_BLOCKED` / `THREW` / `TIMEOUT`.
- [ ] **Emit `missing_signals` list** (S) - Bounded list of `{name, reason}` to explain missing telemetry fields.

### Consistency & Size

- [ ] **Keep blocks bounded** (S) - No large lists; cap missing_signals; do not include raw error stacks by default.
- [ ] **Snake_case on wire** (S) - Ensure these blocks serialize correctly.

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Required Privacy Fields

- **TC-001**: Consent state unknown; verify `privacy.consent_state` present with value `unknown`.
- **TC-002**: Minimal tier; verify `privacy.collection_tier=minimal` present.

### Privacy Signals

- **TC-010**: respect_privacy_signals enabled; verify DNT/GPC booleans present and correct.
- **TC-011**: respect_privacy_signals disabled; verify block still present with explicit boolean.

### Suppression Counters

- **TC-020**: Redacted region suppression; verify counters increment without leaking selectors.

### Capabilities / Missing Signals

- **TC-030**: IndexedDB blocked; verify `capabilities.storage.indexed_db=false` and reason present.
- **TC-031**: Probe throws; verify `missing_signals` includes name + reason `THREW`.
- **TC-032**: Probe times out; verify reason `TIMEOUT`.

### Additional Coverage (Audit)

- **TC-EX-001**: US-6: Privacy + capabilities blocks integration works in default configuration without errors.
- **TC-EX-002**: US-6: Privacy + capabilities blocks integration works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-6: Privacy + capabilities blocks integration produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-6: Privacy + capabilities blocks integration throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-6: Privacy + capabilities blocks integration stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-6: Privacy + capabilities blocks integration (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- These blocks are the audit layer: they must exist even when telemetry modules are empty or suppressed.
