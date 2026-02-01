# SDK Adaptive Sampling & Backpressure Controller (Web SDK)

**Status:** Draft  
**Priority:** High  
**Owner:** kbio Engineering Team  
**Created:** 2026-01-31  
**Last Updated:** 2026-01-31  

This feature defines a cross-cutting controller that keeps the SDK “unbreakable” under load by dynamically reducing collection pressure (sampling/throttling/tier downgrade) while preserving useful telemetry and auditability.

---

## Overview

### Goals

1. Keep CPU/memory/network bounded even on low-end devices or heavy pages.
2. Prefer “degraded but honest” telemetry over crashes or runaway queues.
3. Produce explicit counters and reason codes so the backend can interpret gaps.

### Non-Goals

- Silently dropping data without recording it.
- Attempting to “fix” or “fill in” missing telemetry on the client.

---

## Inputs (Signals the Controller Watches)

1. **Queue pressure**
   - queue bytes vs `transport.max_queue_bytes`
   - oldest queued age vs `transport.max_queue_age_ms`

2. **Payload pressure**
   - estimated payload bytes vs `transport.max_batch_bytes`

3. **CPU pressure**
   - long tasks count/duration (when supported)
   - measured handler/probe timings (where instrumented)

4. **Device/network hints**
   - `privacy.respect_privacy_signals` + DNT/GPC (may force minimal)
   - Save-Data enabled (prefer minimal)

---

## Control Actions (What It Can Do)

1. **Tier downgrade**
   - Switch `privacy.collection_tier` from `standard` -> `minimal` for remainder of page session.
   - Record: `diagnostics.counters.tier_downgrades++`.

2. **Sampling reduction**
   - Mouse: reduce sample Hz (e.g., 30 -> 15 -> 8).
   - Keyboard: keep timing tuples, but cap per-window events; drop overflow.
   - Record: `integrity.dropped_counts.{mouse,keyboard}` increments.

3. **Probe shedding**
   - Device: skip extended probes; abort slow probes at timeout.
   - Record in `telemetry.device.missing_signals` with reason `TIMEOUT` or `DISABLED_BY_TIER`.

4. **Send pacing**
   - Increase `transport.send_interval_ms` temporarily when backend is failing or queue is high.

---

## Wire/Diagnostics Requirements

1. Dropped data must be visible:
   - `integrity.dropped_counts` and/or module-level counters
2. Skipped probes must be visible:
   - `missing_signals` with standard reason codes
3. Tier changes must be visible:
   - diagnostics counters + current `privacy.collection_tier`

---

## Edge Cases

1. **Sudden burst (login page with lots of typing)**
   - Prefer dropping mouse sampling first, not keyboard tuples.

2. **Low memory device**
   - Prefer `drop_oldest` queue policy + tier downgrade early.

3. **Save-Data enabled**
   - Start in minimal tier unless integrator overrides explicitly.

---

## Test Cases

1. **Queue pressure triggers tier downgrade**
   - Given: queue utilization >80%
   - When: controller runs
   - Then: collection_tier becomes minimal; counter increments

2. **Sampling reduction reduces payload size**
   - Given: sustained pointermove
   - When: controller lowers sample Hz
   - Then: next payload has fewer gestures; dropped_counts updated

3. **Probe shedding**
   - Given: device probe exceeds timeout
   - When: controller aborts
   - Then: missing_signals includes TIMEOUT

---

## Accessibility

- Adaptive controls must not interfere with user input; they only change SDK internal sampling/probing.

