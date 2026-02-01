# US-2: Degradation policy + module gating

**Feature**: Cross-Browser and Cross-Device Support (Graceful Degradation)
**Size**: M
**Phase**: MVP
**Dependencies**: US-1

## Description

As a frontend developer, I want a configurable degradation policy (`collect_minimal|collect_standard|halt`) so the SDK behaves deterministically when key APIs are missing/blocked.

## Acceptance Criteria

- [ ] Policy `halt` disables modules whose required APIs are missing and blocks assessments (fail-secure)
- [ ] Policy `collect_minimal` collects only minimal-tier signals
- [ ] Policy `collect_standard` attempts standard-tier signals where possible; skips blocked ones
- [ ] Payload includes capabilities + missing_signals so backend can interpret gaps

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Implement policy evaluation (S)
  - Accept config `compatibility.degradation_policy`
  - Decide per-module enable/disable and tier

- [ ] Add module requirement declarations (M)
  - Device requires canvas OR webgl (minimal)
  - Network requires resource timing (minimal); webrtc optional
  - Mouse requires pointer OR touch

- [ ] Integrate gating into module start logic (S)
  - Start only if requirements satisfied per policy
  - Emit diagnostics warnings when disabled/degraded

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

- **TC-001**: Missing webrtc under collect_standard => network module skips webrtc probes
- **TC-002**: Missing both pointer and touch under halt => mouse module disabled; SDK continues
- **TC-003**: collect_minimal forces modules into minimal signal set

### Error Cases

- **TC-010**: Invalid degradation_policy => defaults to safe value and emits debug warning

### Edge Cases

- **TC-020**: Policy changes at runtime (if supported) reconfigures modules deterministically
- **TC-021**: Assessments blocked when severe degradation detected under halt

### Security Tests

- **TC-040**: Gating never attempts to bypass browser restrictions (no workarounds)

### Additional Coverage (Audit)

- **TC-EX-001**: US-2: Degradation policy + module gating works in default configuration without errors.
- **TC-EX-002**: US-2: Degradation policy + module gating works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-2: Degradation policy + module gating produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-2: Degradation policy + module gating throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-2: Degradation policy + module gating stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-2: Degradation policy + module gating (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-2: Degradation policy + module gating degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Keep gating decisions auditable: record which modules were disabled and why.
