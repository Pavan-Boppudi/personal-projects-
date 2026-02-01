# US-2: SSR-safe imports and init guards

**Feature**: SDK Distribution and Framework Integrations
**Size**: M
**Phase**: MVP
**Dependencies**: US-1

## Description

As a Next.js developer, I want importing the SDK in SSR environments to never crash, and calling `kbio.init()` on the server to fail with a clear, actionable message.

## Acceptance Criteria

- [ ] Importing the package in Node/SSR does not reference browser globals
- [ ] Calling `kbio.init()` outside browser context throws a clear error by default
- [ ] Error includes guidance: “call init client-side only”
- [ ] Optional behavior: allow explicit no-op shim in SSR (if configured)

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Implement `isBrowser()` helper (XS)
  - Check for `window`/`document` existence safely

- [ ] Add init environment guard (S)
  - Validate browser context at start of init
  - Return structured error message

- [ ] Add SSR import smoke tests (S)
  - Node require/import tests that ensure module loads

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

- **TC-001**: Import in SSR does not throw
- **TC-002**: init called in SSR throws “must be called in a browser environment”

### Error Cases

- **TC-010**: Partial globals present (jsdom) => behavior consistent and documented

### Edge Cases

- **TC-020**: Dynamic import client-side works in Next.js
- **TC-021**: Multiple imports across bundles do not create multiple instances unexpectedly

### Security Tests

- **TC-040**: Error messages do not include api_key or config contents

### Additional Coverage (Audit)

- **TC-EX-001**: US-2: SSR-safe imports and init guards works in default configuration without errors.
- **TC-EX-002**: US-2: SSR-safe imports and init guards works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-2: SSR-safe imports and init guards produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-2: SSR-safe imports and init guards throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-2: SSR-safe imports and init guards stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-2: SSR-safe imports and init guards (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-2: SSR-safe imports and init guards degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-2: SSR-safe imports and init guards degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Keep guard logic minimal to avoid false negatives in web workers; document supported environments.
