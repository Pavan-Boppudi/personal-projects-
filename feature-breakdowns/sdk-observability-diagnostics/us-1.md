# US-1: Health check + diagnostics snapshot APIs

**Feature**: SDK Observability and Diagnostics
**Size**: M
**Phase**: MVP
**Dependencies**: None

## Description

As a frontend developer, I want `kbio.health()` and `kbio.getDiagnostics()` to confirm integration health, so I can validate that collection and transport are operating without guessing.

## Acceptance Criteria

- [ ] `kbio.health()` returns `{ status: ok|degraded|blocked, reasons: string[], capabilities: object }`
- [ ] `kbio.getDiagnostics()` returns stable, typed diagnostics snapshot
- [ ] Snapshot includes SDK version/instance_id, active modules, counters, recent sanitized errors
- [ ] Snapshot contains no secrets and no raw telemetry payload dumps by default

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Implement `DiagnosticsManager` core state (M)
  - SDK identity metadata
  - Module status registry
  - Counter map (bounded key set)
  - Recent errors ring buffer (N=20)

- [ ] Implement `health()` evaluation (S)
  - Use capability matrix + module states + last errors
  - Classify status and reasons deterministically

- [ ] Implement `getDiagnostics()` (S)
  - Return immutable snapshot
  - Ensure stable shape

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

- **TC-001**: health() returns ok when modules enabled and transport sending
- **TC-002**: health() returns degraded when some capabilities blocked but minimal collection works
- **TC-003**: getDiagnostics() returns counters and empty recentErrors when none

### Error Cases

- **TC-010**: health() returns blocked when consent required but denied (if privacy enabled)
- **TC-011**: getDiagnostics() never throws even if internal counters contain unexpected values

### Privacy/Security Tests

- **TC-040**: diagnostics snapshot never includes api_key
- **TC-041**: diagnostics snapshot never includes raw payload bodies

### Additional Coverage (Audit)

- **TC-EX-001**: US-1: Health check + diagnostics snapshot APIs works in default configuration without errors.
- **TC-EX-002**: US-1: Health check + diagnostics snapshot APIs works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-1: Health check + diagnostics snapshot APIs produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-1: Health check + diagnostics snapshot APIs throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-1: Health check + diagnostics snapshot APIs stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-1: Health check + diagnostics snapshot APIs (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-1: Health check + diagnostics snapshot APIs degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Health should be conservative and explainable: reasons should be actionable for integrators.
