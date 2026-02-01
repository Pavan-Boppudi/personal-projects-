# US-2: Leader-only background flush scheduling

**Feature**: SDK Multi-Tab Coordination
**Size**: M
**Phase**: MVP
**Dependencies**: US-1

## Description

As an SDK maintainer, I want only the leader tab to run background flush and health checks, so the persistent queue is drained efficiently without N tabs duplicating work.

## Acceptance Criteria

- [ ] Only leader runs periodic background flush loop
- [ ] Non-leader tabs can still flush for critical actions (configurable)
- [ ] Background flush loop stops immediately on leadership loss

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).
- [ ] Configuration is validated and invalid values are rejected/clamped deterministically.

## Technical Tasks

- [ ] Integrate leader state with transport (M)
  - Start/stop background flush based on leader status
  - Expose “isLeader” to transport

- [ ] Add critical-action exception policy (S)
  - Allow non-leader to flush on explicit critical action if configured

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
- [ ] **Rate limiting/backpressure** (S) - Add caps and deterministic drop policy where high-volume data exists.

## Test Cases

### Happy Path

- **TC-001**: Leader performs periodic flush; non-leaders do not
- **TC-002**: Leadership handoff transfers flush responsibility cleanly

### Edge Cases

- **TC-020**: Non-leader critical action triggers immediate flush when allowed
- **TC-021**: Non-leader critical action does not flush when disallowed (documented)

### Additional Coverage (Audit)

- **TC-EX-001**: US-2: Leader-only background flush scheduling works in default configuration without errors.
- **TC-EX-002**: US-2: Leader-only background flush scheduling works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-2: Leader-only background flush scheduling produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-2: Leader-only background flush scheduling throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-2: Leader-only background flush scheduling stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-2: Leader-only background flush scheduling (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-2: Leader-only background flush scheduling degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-2: Leader-only background flush scheduling degraded-mode reason codes are stable and documented.
- **TC-EX-062**: US-2: Leader-only background flush scheduling degraded-mode reason codes are stable and documented.
- **TC-EX-063**: US-2: Leader-only background flush scheduling degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Prefer leader-only queue draining to reduce redundant keepalive/beacon usage on exit.
