# SDK Observability and Diagnostics - JavaScript SDK

**Status:** Draft
**Priority:** High
**Owner:** kbio Engineering Team
**Created:** 2026-01-31
**Last Updated:** 2026-02-01

---

## Overview

### Summary

**A privacy-safe diagnostics surface** that helps developers validate integration and helps security teams audit runtime behavior, without exposing raw sensitive telemetry. This feature supports ETHOS requirements for auditability, reliability, and integration speed by providing health checks, counters, structured logs (debug-only), and a consistent event/error model.

### Problem Statement

SDK integrations often fail silently:

- events are suppressed by privacy rules
- collectors are disabled by missing APIs
- transmissions fail due to auth/network/config issues

Without diagnostics, developers lose hours and security teams lose trust in the system.

### Goals

**Primary Goals:**

1. **Health Check**: `kbio.health()` returns readiness and capability summary.
2. **Diagnostics Snapshot**: `kbio.getDiagnostics()` returns counters and recent errors.
3. **Structured Logging**: Debug logs are structured and privacy-safe.
4. **Auditability**: Track what modules were active, what was suppressed, and what was transmitted.

**Secondary Goals:**

- Provide a "self test" mode for staging that validates major collectors and transport.

### Non-Goals

- Shipping a full UI dashboard in the SDK
- Logging raw event streams in production by default

---

## User Stories

### Primary User Story

**As a** frontend developer,
**I want** a way to confirm kbio is working (without guesswork),
**So that** I can integrate in under 1 hour.

---

## Functional Requirements

### Core Functionality

#### 1. Public APIs

- `kbio.health(): { status: 'ok'|'degraded'|'blocked', reasons: string[], capabilities: object }`
- `kbio.getDiagnostics(): KbioDiagnostics`
- `kbio.setDiagnosticsExporter(fn, options?): unsubscribe`
- `kbio.selfTest(options?): Promise<{ status, checks }>`
- `kbio.getPersistedDiagnostics(): PersistedDiagnostics | null`
- `kbio.clearPersistedDiagnostics(): void`
- `kbio.on(eventName, cb): unsubscribe`
  - events: `error`, `warning`, `payload_queued`, `payload_sent`, `assessment_received`, `consent_changed`

Diagnostics must include:
- sdk version
- active modules
- consent state (if enabled)
- capability matrix
- transport status (queue + send counters)
- counters:
  - keyboard events captured/suppressed
  - mouse windows captured/suppressed
  - payloads queued/sent/failed
- last N errors (sanitized)

Recommended shape (illustrative):
```typescript
interface KbioDiagnostics {
  sdk: { name: string; version: string; instance_id: string };
  capabilities: Record<string, any>;
  privacy?: { consent_state: 'unknown'|'granted'|'denied'; collection_tier: 'minimal'|'standard'|'extended' };
  transport?: { queued: number; sent: number; failed: number };
  counters: Record<string, number>;
  recentErrors: { code: string; message: string; at: string }[];
}
```

#### 2. Debug Mode

`config.diagnostics.debug: boolean` enables:
- console logs with stable tags (e.g., `[kbio] transport send failed ...`)
- no raw payload dumps unless `debugPayloads=true` and the payload is sanitized

#### 3. Performance Regression Detection (Optional)

In debug/staging, the SDK may observe long tasks to detect regressions:

- Use `PerformanceObserver` with `entryTypes: ['longtask']` where supported.
- Record only aggregate counts and durations (never record stack traces or DOM details).

Example diagnostics fields:
- `performance.long_task_count`
- `performance.long_task_total_ms`
- `performance.long_task_max_ms`

If long tasks attributable to the SDK are suspected (e.g., spikes during init/flush), the SDK should:
- emit a `warning` event
- recommend lowering `privacy.collection_tier` or tightening device probe budgets

#### 4. Diagnostics Export + Persistence (Optional)

- Export snapshots via `kbio.setDiagnosticsExporter(fn, options)` with rate limiting:
  - `interval_ms` (default 30s)
  - `max_calls_per_minute` (default 6)
  - `include_recent_errors` (default true)
- Persist a bounded snapshot (counters + error codes) when enabled:
  - `diagnostics.persistence.enabled` (default false)
  - `diagnostics.persistence.storage` (`session` default, `local` optional)
  - `diagnostics.persistence.ttl_ms` (default 5 minutes)
  - `diagnostics.persistence.max_bytes` (default 4096)
- Long task monitoring options:
  - `diagnostics.long_task_monitoring` (default `diagnostics.debug`)
  - `diagnostics.long_task_warn_ms` (default 200ms)

---

## Technical Implementation

### Architecture Overview

Implement a `DiagnosticsManager`:

- listens to module events
- keeps counters in memory
- stores a bounded ring buffer of recent sanitized errors
- exposes `health()` and `getDiagnostics()`

### Integration Points

**Integration: Privacy, Consent, and Compliance Controls**
- Interaction Type: Depends on
- Changes Required: expose suppression counters and consent changes
- Impact Assessment: Medium
- Backward Compatibility: Additive

**Integration: Cross-Browser Support**
- Interaction Type: Depends on
- Changes Required: expose capability matrix and reasons
- Impact Assessment: Medium

**Integration: Transport**
- Interaction Type: Depends on
- Changes Required: expose queue/send counters and sanitized last errors
- Impact Assessment: Medium

---

## Test Cases

**Test: Diagnostics counters increment**
- Given: events captured and suppressed
- When: getDiagnostics called
- Then: counters reflect activity

**Test: Error sanitation**
- Given: transport error includes request details
- When: stored in diagnostics
- Then: apiKey and raw payload not present

**Test: Long task aggregation (when supported)**
- Given: a simulated long task occurs during init/flush
- When: PerformanceObserver reports `longtask`
- Then: diagnostics aggregates counts/durations without recording DOM details

---

## Accessibility

- Diagnostics are non-invasive: no overlays, no DOM mutation required, no input interception.
- Logging must not degrade assistive technology flows.
