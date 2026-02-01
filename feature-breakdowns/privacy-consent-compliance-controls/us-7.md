# US-7: Consent persistence hooks (optional)

**Feature**: Privacy, Consent, and Compliance Controls
**Size**: S
**Phase**: MVP
**Dependencies**: US-1

## Description

As an integrator, I want optional hooks to persist and restore consent state (e.g., from a CMP), so the SDK can start with the correct consent state without hard-coding a specific vendor or reading CMP cookies directly.

## Acceptance Criteria

- [ ] SDK supports optional consent persistence hooks (customer-provided)
- [ ] Hooks are best-effort: hook failures do not crash the SDK
- [ ] When consent_mode is `required`, initial state remains `unknown` until consent is explicitly restored or set
- [ ] Restored consent state includes `updatedAt` and `source` metadata when available
- [ ] SDK does not attempt to scan cookies/localStorage for CMP data unless explicitly provided by hooks

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Define persistence hook interface (S)
  - `get(): Promise<{ state, updatedAt?, source? } | null> | { ... } | null`
  - `set(state, meta): void | Promise<void>`

- [ ] Integrate hooks into PrivacyManager init (M)
  - Call get() during init, time-bounded
  - Apply returned state if present and valid

- [ ] Integrate hooks on consent changes (S)
  - Call set() when setConsent/optIn/optOut change state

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

## Test Cases

### Happy Path

- **TC-001**: get() returns granted => SDK starts in granted (when allowed) and collectors can start
- **TC-002**: get() returns denied => SDK starts denied and collectors remain stopped
- **TC-003**: set() called on setConsent updates

### Error Cases

- **TC-010**: get() throws => SDK continues with unknown; diagnostics records hook failure
- **TC-011**: set() throws => SDK continues; diagnostics records hook failure

### Edge Cases

- **TC-020**: get() resolves slowly => time budget exceeded; SDK continues with unknown deterministically
- **TC-021**: get() returns invalid shape => ignored; diagnostics records reason

### Security/Privacy Tests

- **TC-040**: hooks never receive api_key and never cause it to be logged

### Additional Coverage (Audit)

- **TC-EX-001**: US-7: Consent persistence hooks (optional) works in default configuration without errors.
- **TC-EX-002**: US-7: Consent persistence hooks (optional) works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-7: Consent persistence hooks (optional) produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-7: Consent persistence hooks (optional) throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-7: Consent persistence hooks (optional) stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-7: Consent persistence hooks (optional) (no DOM text, no clipboard, no secrets).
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

- This is a bridge for CMP integration, not a CMP implementation.
