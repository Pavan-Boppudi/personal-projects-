# Feature: SDK Data Collection Hardening (Unbreakable Mode)

**Feature ID**: sdk-data-collection-hardening

## Overview

Non-negotiable hardening requirements ensuring the SDK never breaks the host app, never leaks prohibited data, makes no third-party network calls, enforces consent/redaction at capture time, provides idempotent delivery, and keeps resource usage bounded with explicit degradation reporting.

## Summary
- **Total User Stories**: 10
- **Total Technical Tasks**: 90+
- **Total Test Cases**: 260+
- **Estimated Complexity**: 7-11 days

## Phase Breakdown
- **MVP**: 7 stories, ~5-7 days
- **V1**: 2 stories, ~1-2 days
- **V2**: 1 story, ~1 day

## User Stories

### MVP Phase

- [US-1: No-crash invariant + safe wrappers everywhere](us-1.md) (Size: M, Deps: Cross-browser)
- [US-2: Prohibited-data enforcement and URL normalization](us-2.md) (Size: L, Deps: Privacy + Payload schema)
- [US-3: Bounded resources + explicit degradation reporting](us-3.md) (Size: M, Deps: Transport + Controller)
- [US-4: Idempotent delivery invariant enforcement](us-4.md) (Size: S, Deps: Transport)
- [US-5: Consent/redaction at capture time](us-5.md) (Size: S, Deps: Privacy)
- [US-6: Unload safety](us-6.md) (Size: S, Deps: Transport)
- [US-7: Long task prevention on hot paths](us-7.md) (Size: M, Deps: Perf harness)

### V1 Phase

- [US-8: Multi-tab duplication prevention](us-8.md) (Size: M, Deps: Multi-tab)
- [US-9: Diagnostics completeness for hardening signals](us-9.md) (Size: S, Deps: Diagnostics)

### V2 Phase

- [US-10: Security review checklist automation](us-10.md) (Size: M, Deps: Harness)

## Dependency Graph

### Level 0
- US-1

### Level 1
- US-2, US-4, US-5

### Level 2
- US-3, US-6, US-7

### Level 3
- US-8, US-9

### Level 4
- US-10

## Technical Architecture

### Cross-Cutting Mechanisms (Proposed)
- `src/compat/SafeApi.ts` wrappers + timeouts around all probes
- `src/privacy/PrivacyManager.ts` capture-time gating + redaction
- `src/transport/Transport.ts` idempotent queueing/retry/backpressure
- `src/control/BackpressureController.ts` adaptive throttling
- `src/diagnostics/DiagnosticsManager.ts` counters + reason codes
