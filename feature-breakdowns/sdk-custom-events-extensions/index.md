# Feature: SDK Custom Events & Extensions

**Feature ID**: sdk-custom-events-extensions

## Overview

Integrator-facing API for attaching bounded, allowlisted first-party application events (`kbio.track(name, props?)`) to kbio telemetry without leaking sensitive data. Events are encoded under `telemetry.app` in the canonical wire payload.

## Summary
- **Total User Stories**: 9
- **Total Technical Tasks**: 70+
- **Total Test Cases**: 220+
- **Estimated Complexity**: 5-8 days

## Phase Breakdown
- **MVP**: 6 stories, ~4-5 days
- **V1**: 2 stories, ~1-2 days
- **V2**: 1 story, ~1 day

## User Stories

### MVP Phase

- [US-1: `kbio.track()` API with allowlist-first policy](us-1.md) (Size: M, Deps: Privacy)
- [US-2: PII/sensitive key denylist + value validation](us-2.md) (Size: M, Deps: US-1)
- [US-3: Rate limiting + bounded buffering integrated with transport](us-3.md) (Size: M, Deps: US-1, Transport)
- [US-4: `setEventAllowlist](us-4.md) (Size: S, Deps: US-1)
- [US-5: Diagnostics counters and health impact](us-5.md) (Size: S, Deps: Diagnostics)
- [US-6: Page unload behavior](us-6.md) (Size: S, Deps: Transport)

### V1 Phase

- [US-7: Namespacing/versioning for events](us-7.md) (Size: S, Deps: US-1)
- [US-8: Customer-defined safe transforms](us-8.md) (Size: M, Deps: US-2)

### V2 Phase

- [US-9: Extension hooks for custom modules](us-9.md) (Size: M, Deps: Core SDK)

## Dependency Graph

### Level 0
- US-1

### Level 1
- US-2, US-3, US-4

### Level 2
- US-5, US-6, US-7, US-8

### Level 3
- US-9

## Technical Architecture

### New Components (Proposed)
- `src/app-events/AppEventManager.ts` - buffer + validation + counters
- `src/app-events/AppEventPolicy.ts` - allowlist/denylist config + validators

### Modified Components (Proposed)
- SDK surface: `track()`, `setEventAllowlist()`
- Payload builder: attaches `telemetry.app.events`
