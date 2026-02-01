# US-5: Flush/page-exit delivery budget checks

**Feature**: SDK Performance Budget Harness
**Size**: M
**Phase**: MVP
**Dependencies**: Transport

## Description

As a reliability engineer, I want explicit budgets and tests for flush and page-exit delivery so payloads remain deliverable via `sendBeacon`/`fetch keepalive` and unload handlers never block or exceed time/size constraints.

## Acceptance Criteria

- [ ] Harness measures:
  - flush serialization time
  - send attempt latency (best-effort)
  - unload handler runtime (pagehide/visibilitychange path)
- [ ] Exit-delivery budgets are enforced:
  - typical payload <= 60KB target (better exit delivery odds)
  - hard per-payload cap <= 256KB (split otherwise)
  - unload handler work bounded (e.g., <10ms typical)
- [ ] Harness verifies no blocking unload patterns (no sync XHR; no beforeunload prompts).

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).
- [ ] Configuration is validated and invalid values are rejected/clamped deterministically.

## Technical Tasks

### Scenarios

- [ ] **Flush scenario** (S) - Generate buffered data; trigger `flush()`; record serialization/send timings.
- [ ] **Exit scenario** (M) - Trigger `pagehide` in Playwright; ensure unload path attempts sendBeacon/keepalive.

### Measurements

- [ ] **Measure payload byte size** (S) - Capture payload bytes prior to send.
- [ ] **Measure handler duration** (S) - Use `performance.now()` around unload handler entry/exit.

### Assertions

- [ ] **Validate split behavior** (S) - If payload exceeds cap, verify splitting occurs and each part is within cap.
- [ ] **Validate non-blocking** (S) - Ensure no synchronous network calls are used on unload.

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Exit Delivery

- **TC-001**: pagehide triggers best-effort send; verify method used is recorded in transport diagnostics.
- **TC-002**: Unload handler stays within time budget on harness page.

### Size

- **TC-010**: Payload near target size (60KB); verify still deliverable and under cap.
- **TC-011**: Payload exceeds hard cap; verify split behavior produces compliant payload parts.

### Non-blocking

- **TC-020**: Assert no sync XHR is used in unload path; no beforeunload dialogs.

### Additional Coverage (Audit)

- **TC-EX-001**: US-5: Flush/page-exit delivery budget checks works in default configuration without errors.
- **TC-EX-002**: US-5: Flush/page-exit delivery budget checks works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-5: Flush/page-exit delivery budget checks produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-5: Flush/page-exit delivery budget checks throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-5: Flush/page-exit delivery budget checks stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-5: Flush/page-exit delivery budget checks (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-5: Flush/page-exit delivery budget checks degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-5: Flush/page-exit delivery budget checks degraded-mode reason codes are stable and documented.
- **TC-EX-062**: US-5: Flush/page-exit delivery budget checks degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Exit delivery is fragile; budgets here protect real-world telemetry reliability.
