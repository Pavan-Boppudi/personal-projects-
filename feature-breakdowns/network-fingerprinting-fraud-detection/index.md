# Feature: Network Telemetry Data Collection

**Feature ID**: network-fingerprinting-fraud-detection

## Overview

Collect privacy-safe, client-available network telemetry that:
- helps interpret behavioral biometrics under latency variability,
- improves delivery observability (endpoint RTT + transport health),
- supports graceful degradation across browser restrictions,
- never leaks browsing content (no per-resource URLs) and never calls third parties.

### Non-Negotiable Constraints (from the spec)

- No third-party network calls from the browser.
- No client-side public IP discovery; backend infers IP from first-party request.
- No DNS probing (not feasible safely in browser JS).
- WebRTC collection is boolean availability only; do not enumerate ICE candidates or local IPs in standard tiers.

## Summary
- **Total User Stories**: 8
- **Total Technical Tasks**: 70+
- **Total Test Cases**: 200+
- **Estimated Complexity**: 6-10 days

## Phase Breakdown
- **MVP**: 5 stories, ~4-6 days
- **V1**: 2 stories, ~1-3 days
- **V2**: 1 story, ~1 day

## User Stories

### MVP Phase

- [US-1: Collect connection hints (Network Information API)](us-1.md) (Size: M, Deps: None)
- [US-2: Measure endpoint RTT (first-party only)](us-2.md) (Size: M, Deps: US-1)
- [US-3: Resource Timing aggregate summary (no URLs)](us-3.md) (Size: M, Deps: US-1)
- [US-4: WebRTC availability boolean only](us-4.md) (Size: S, Deps: None)
- [US-5: Missing signals + capabilities integration](us-5.md) (Size: M, Deps: US-1, US-3, US-4)

### V1 Phase

- [US-6: Consent/tier gating + Save-Data behavior](us-6.md) (Size: M, Deps: Privacy)
- [US-7: Bounded sampling + time budgets (<=5ms/tick)](us-7.md) (Size: M, Deps: US-1, US-3)

### V2 Phase

- [US-8: Diagnostics + SRE-focused transport health linkage](us-8.md) (Size: M, Deps: Transport + Diagnostics)

## Dependency Graph

### Level 0 (No dependencies)
- US-1, US-4

### Level 1 (Depends on Level 0)
- US-2, US-3, US-5

### Level 2 (Depends on Level 1)
- US-6, US-7

### Level 3 (Depends on Level 2)
- US-8

## Technical Architecture (Proposed)

### New Components
- `src/network/NetworkTelemetryCollector.ts` - orchestrates collection and produces `telemetry.network`
- `src/network/ConnectionHints.ts` - reads/clamps Network Information API values
- `src/network/ResourceTimingSummary.ts` - aggregates Resource Timing without URLs

### Integrations
- Payload schema: `features/sdk-data-payload-schema.md` (`telemetry.network`)
- Cross-browser: `features/cross-browser-cross-device-support.md` (`capabilities`, reasons)
- Privacy: `features/privacy-consent-compliance-controls.md` (consent gating + tier)
- Transport: `features/sdk-transport-batching-retry.md` (endpoint RTT + send health counters)
- Hardening: `features/sdk-data-collection-hardening.md` (no third-party calls)

