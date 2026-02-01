# US-7: Long task prevention on hot paths

**Feature**: SDK Data Collection Hardening (Unbreakable Mode)
**Size**: M
**Phase**: MVP
**Dependencies**: Perf harness

## Description

As an SDK maintainer, I need to guarantee that the SDK does not create long tasks (>50ms) or noticeable input latency by keeping per-event handlers lightweight, pushing heavy work to flush-time, and enforcing performance budgets via instrumentation and CI.

## Acceptance Criteria

- [ ] Keyboard and mouse hot-path handlers do O(1) bounded work (no DOM queries, no JSON serialization, no storage I/O).
- [ ] Known expensive operations (hashing, sorting, schema validation, IDB writes) occur only on focus/blur, flush, or background tasks.
- [ ] When budgets are exceeded, SDK degrades deterministically (reduce sampling, drop oldest) and reports degradation.
- [ ] CI/perf harness enforces budgets and flags regressions before release.

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Budget Definition

- [ ] **Define hot-path budgets** (S) - e.g., keyboard p95 <2ms, mouse per-sample work bounded, no long tasks.
- [ ] **Define flush-time budgets** (S) - serialization and network send budgets separate from per-event budgets.

### Code-Level Guardrails

- [ ] **Move DOM work off hot path** (M) - Redaction checks on focus/interaction boundaries.
- [ ] **Move serialization off hot path** (S) - Only serialize on flush/enqueue.
- [ ] **Avoid per-event allocations** (M) - Use tuple arrays, ring buffers, and re-used scratch objects.
- [ ] **Cap internal maps/queues** (S) - Prevent unbounded pending-event maps and arrays.

### Instrumentation (Opt-in)

- [ ] **Add lightweight handler timing** (M) - Bucketed histograms/counters, not per-event logs.
- [ ] **Add long task observer (debug only)** (M) - `PerformanceObserver('longtask')` to count occurrences.

### Degradation Strategies

- [ ] **Throttle sampling** (M) - Reduce sample Hz under load.
- [ ] **Drop oldest deterministically** (S) - If buffers exceed caps.
- [ ] **Record degradation** (S) - Counters/reason codes in diagnostics/integrity metadata.

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Hot Path Budgets

- **TC-001**: Keyboard handler p95 stays under target budget during sustained typing.
- **TC-002**: Mouse move handler stays bounded under high-frequency pointermove.
- **TC-003**: Verify no DOM queries occur in hot path (instrumentation/mocking).
- **TC-004**: Verify no JSON serialization occurs in hot path.

### Long Tasks

- **TC-010**: With debug longtask observer enabled, verify zero or near-zero long tasks attributable to SDK in common flows.

### Degradation

- **TC-020**: Under forced CPU throttling, verify sampling reduces and degradation counters increment.
- **TC-021**: Buffer cap exceeded; verify drops happen deterministically and are reported.

### Additional Coverage (Audit)

- **TC-EX-001**: US-7: Long task prevention on hot paths works in default configuration without errors.
- **TC-EX-002**: US-7: Long task prevention on hot paths works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-7: Long task prevention on hot paths produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-7: Long task prevention on hot paths throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-7: Long task prevention on hot paths stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-7: Long task prevention on hot paths (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-7: Long task prevention on hot paths degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- “No long tasks” is achieved by designing the data path (capture vs flush), not by trying to “optimize later”.
