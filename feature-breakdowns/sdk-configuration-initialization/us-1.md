# US-1: Basic SDK Initialization

**Feature**: SDK Configuration & Initialization
**Size**: M
**Phase**: MVP
**Dependencies**: None

## Description

As a frontend developer, I want to initialize the SDK with a single configuration object via `kbio.init(config)`, so integration is fast, safe-by-default, and deterministic.

## Acceptance Criteria

- [ ] `kbio.init(config)` accepts a `KbioConfig` object with required fields (`app_id`, `api_key`, `endpoint`)
- [ ] Init initializes core managers in a safe order (privacy/capabilities/diagnostics before collectors)
- [ ] Init does not access browser globals at import-time (SSR-safe import); runtime guard behavior is handled (see US-7)
- [ ] Init never logs secrets (api_key)
- [ ] Init returns deterministically (Promise or void per API decision; behavior documented and stable)

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Define `KbioConfig` public type (S)
  - Required: `app_id`, `api_key`, `endpoint`
  - Optional: `privacy`, `collectors`, `transport`, `critical_actions`, `diagnostics`, `compatibility`

- [ ] Implement init orchestration (M)
  - Validate config before starting modules (US-2)
  - Apply defaults (US-3)
  - Initialize diagnostics and capability manager
  - Initialize privacy manager
  - Initialize transport
  - Start enabled collectors (gated by privacy + capability)

- [ ] Ensure secrets are stored and handled safely (S)
  - Never log api_key
  - Keep api_key out of diagnostics snapshots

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

- **TC-001**: Init with minimal config succeeds (`app_id`, `api_key`, `endpoint`)
- **TC-002**: Init with recommended config succeeds (privacy + collectors + transport + critical_actions + diagnostics)
- **TC-003**: Modules are initialized in correct order (privacy gating active before collectors attach listeners)

### Error Cases

- **TC-010**: Init with missing required fields fails validation before starting any module

### Edge Cases

- **TC-020**: Init does not log api_key even when debug enabled

### Performance Tests

- **TC-030**: Init stays within budget in harness (e.g., <50ms p95, integration with perf harness)

### Additional Coverage (Audit)

- **TC-EX-001**: US-1: Basic SDK Initialization works in default configuration without errors.
- **TC-EX-002**: US-1: Basic SDK Initialization works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-1: Basic SDK Initialization produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-1: Basic SDK Initialization throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-1: Basic SDK Initialization stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-1: Basic SDK Initialization (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-1: Basic SDK Initialization degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-1: Basic SDK Initialization degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Identity is explicit via `kbio.identify()` and is not auto-derived from DOM/JWT/SSO.
