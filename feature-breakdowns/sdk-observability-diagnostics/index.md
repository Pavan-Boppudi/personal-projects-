# Feature: SDK Observability and Diagnostics

**Feature ID**: sdk-observability-diagnostics

## Overview

Privacy-safe diagnostics surface that helps developers validate integration (health checks, counters, recent errors) and helps security teams audit runtime behavior without exposing raw telemetry.

## Summary
- **Total User Stories**: 10
- **Total Technical Tasks**: 90+
- **Total Test Cases**: 250+
- **Estimated Complexity**: 6-9 days

## Phase Breakdown
- **MVP**: 6 stories, ~4-6 days
- **V1**: 3 stories, ~2-3 days
- **V2**: 1 story, ~1 day

## User Stories

### MVP Phase

- [US-1: Health check + diagnostics snapshot APIs](us-1.md) (Size: M, Deps: None)
- [US-2: Event subscription API (`kbio.on`) and core events](us-2.md) (Size: M, Deps: US-1)
- [US-3: Error sanitation + bounded error history](us-3.md) (Size: M, Deps: US-1)
- [US-4: Structured debug logging](us-4.md) (Size: S, Deps: US-1)
- [US-5: Counters for module activity and suppression](us-5.md) (Size: M, Deps: Privacy + collectors)
- [US-6: Transport counters and last error](us-6.md) (Size: S, Deps: Transport)

### V1 Phase

- [US-7: Long task aggregation](us-7.md) (Size: M, Deps: US-1)
- [US-8: “Self-test” integration mode](us-8.md) (Size: S, Deps: US-1)
- [US-9: Diagnostics export hooks](us-9.md) (Size: S, Deps: US-1)

### V2 Phase

- [US-10: Diagnostics persistence](us-10.md) (Size: M, Deps: US-1)

## Dependency Graph

### Level 0
- US-1

### Level 1
- US-2, US-3, US-4, US-5

### Level 2
- US-6, US-7, US-8, US-9

### Level 3
- US-10

## Technical Architecture

### New Components (Proposed)
- `src/diagnostics/DiagnosticsManager.ts` - counters, recent errors ring buffer, health status
- `src/diagnostics/EventBus.ts` - event emitter with unsubscribe
- `src/diagnostics/Sanitizer.ts` - redaction for errors/logs (api_key, payload, PII patterns)
