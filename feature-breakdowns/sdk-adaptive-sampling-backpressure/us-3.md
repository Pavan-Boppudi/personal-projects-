# US-3: Probe shedding and timeouts for device probes

**Feature**: SDK Adaptive Sampling & Backpressure Controller
**Size**: M
**Phase**: MVP
**Dependencies**: US-1

## Description

As an SDK maintainer, I want slow/expensive device probes to be time-bounded and shed under pressure, so init and runtime remain within budgets.

## Acceptance Criteria

- [ ] Device probes enforce per-probe timeouts (standard <=15ms, extended <=25ms)
- [ ] Under CPU/queue pressure, extended probes are skipped and missing_signals recorded with reason codes
- [ ] Probe timeouts do not crash the app and are visible in diagnostics

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).
- [ ] Configuration is validated and invalid values are rejected/clamped deterministically.

## Technical Tasks

- [ ] Add probe budget configuration (S)
  - Standard/extended timeouts
  - Per-probe allowlist

- [ ] Implement probe timeout wrapper (M)
  - Abort/skip probe after budget
  - Record `missing_signals` with reason `TIMEOUT`

- [ ] Implement probe shedding policy (S)
  - Skip extended probes when tier=minimal or cpu_high
  - Record reason `DISABLED_BY_TIER` / `DISABLED_BY_PRESSURE`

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

- **TC-001**: Slow probe exceeds budget => recorded as TIMEOUT and skipped
- **TC-002**: Tier downgrade to minimal skips extended probes with reason DISABLED_BY_TIER

### Edge Cases

- **TC-020**: Probe timeout does not leave dangling timers/promises

### Performance Tests

- **TC-030**: Probe shedding reduces init time under simulated slow environment

### Additional Coverage (Audit)

- **TC-EX-001**: US-3: Probe shedding and timeouts for device probes works in default configuration without errors.
- **TC-EX-002**: US-3: Probe shedding and timeouts for device probes works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-3: Probe shedding and timeouts for device probes produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-3: Probe shedding and timeouts for device probes throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-3: Probe shedding and timeouts for device probes stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-3: Probe shedding and timeouts for device probes (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-3: Probe shedding and timeouts for device probes degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-3: Probe shedding and timeouts for device probes degraded-mode reason codes are stable and documented.
- **TC-EX-062**: US-3: Probe shedding and timeouts for device probes degraded-mode reason codes are stable and documented.
- **TC-EX-063**: US-3: Probe shedding and timeouts for device probes degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- “Skip and explain” beats “run and risk jank”: always record missing_signals reasons for backend interpretation.
