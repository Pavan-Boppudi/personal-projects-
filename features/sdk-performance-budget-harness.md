# SDK Performance Budget Harness (Web SDK)

**Status:** Draft  
**Priority:** High  
**Owner:** kbio Engineering Team  
**Created:** 2026-01-31  
**Last Updated:** 2026-01-31  

This feature defines how kbio enforces “unbreakable” performance constraints in CI and staging: bundle size, CPU time, long tasks, and payload byte caps.

---

## Overview

### Goals

1. Prevent regressions that cause UX issues (jank, long tasks, memory blowups).
2. Ensure telemetry remains deliverable on page-exit paths (beacon/keepalive size constraints).
3. Provide auditable, repeatable performance measurements (not anecdotes).

### Non-Goals

- Exact p95 latencies across all customer apps (we measure representative harnesses and budgets).

---

## Budgets (Default Targets)

1. **Bundle size**
   - SDK bundle (min+gzip): <= 100KB target (PRD), hard fail at 150KB.

2. **Init cost**
   - `kbio.init()` main-thread CPU: <= 50ms (p95) in test harness pages.

3. **Hot-path cost**
   - Keyboard per-event: <= 2ms (p95) per keystroke handler time.
   - Mouse per-event: minimal work; sampling at configured Hz; no long tasks created by handlers.

4. **Collector probe budgets**
   - Device probes must enforce timeouts (per-probe <= 15ms standard, <= 25ms extended).

5. **Payload budgets**
   - Default payload size: <= 60KB (to preserve exit delivery probability).
   - Hard cap per payload: <= 256KB (split otherwise).

---

## Measurement Strategy

### A) Browser-based Perf Tests (Playwright)

Run a fixed set of pages that simulate:

- typing bursts (keyboard module)
- pointer movement (mouse module)
- init + device collector probes
- transport flush under visibility changes

Collect:
- `PerformanceObserver('longtask')` counts/durations (where supported)
- `performance.now()` timings around SDK operations
- payload byte sizes before send

Fail conditions:
- long tasks attributable to SDK exceed thresholds (e.g., any >50ms on hot path)
- p95 init cost exceeds budget
- payload caps violated

### B) Static Checks

- bundle size check in CI (build artifact inspection)
- schema validation for payload samples against `schemas/kbio-telemetry-payload.schema.json`

---

## Test Cases (Acceptance)

1. **Init budget test**
   - Given: clean page load
   - When: call kbio.init()
   - Then: p95 init time <= 50ms

2. **Hot path keyboard test**
   - Given: simulate 200 key events
   - When: handlers run
   - Then: p95 handler time <= 2ms; no long tasks created

3. **Payload byte cap**
   - Given: synthetic buffered data approaching cap
   - When: flush
   - Then: payload split occurs; each payload <= max_batch_bytes

4. **No raw payload leakage in logs**
   - Given: diagnostics debug enabled
   - When: errors occur
   - Then: api_key and prohibited data never printed

---

## Accessibility

- Performance harness checks must ensure the SDK does not introduce input lag or interfere with assistive tech flows.
- Tests should include keyboard-only navigation and ensure the SDK does not block default behaviors.
