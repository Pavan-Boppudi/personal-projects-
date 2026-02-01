# Feature: SDK Performance Budget Harness

**Feature ID**: sdk-performance-budget-harness

## Overview

CI/staging harness that enforces “unbreakable” performance constraints: bundle size, init/hot-path CPU time, long task limits, and payload byte caps. Produces auditable, repeatable measurements.

## Summary
- **Total User Stories**: 9
- **Total Technical Tasks**: 80+
- **Total Test Cases**: 200+
- **Estimated Complexity**: 6-10 days

## Phase Breakdown
- **MVP**: 6 stories, ~4-6 days
- **V1**: 2 stories, ~1-2 days
- **V2**: 1 story, ~1 day

## User Stories

### MVP Phase

- [US-1: Bundle size budget checks in CI](us-1.md) (Size: M, Deps: Build pipeline)
- [US-2: Playwright perf harness for init and hot paths](us-2.md) (Size: L, Deps: US-1)
- [US-3: Payload byte cap and schema validation checks](us-3.md) (Size: M, Deps: US-2)
- [US-4: Init regression budget for capability probes](us-4.md) (Size: S, Deps: Cross-browser)
- [US-5: Flush/page-exit delivery budget checks](us-5.md) (Size: M, Deps: Transport)
- [US-6: “No sensitive log leakage” checks](us-6.md) (Size: S, Deps: Diagnostics)

### V1 Phase

- [US-7: Reporting artifacts](us-7.md) (Size: S, Deps: US-2)
- [US-8: Baseline comparisons across versions](us-8.md) (Size: M, Deps: US-7)

### V2 Phase

- [US-9: Customer harness integration guide](us-9.md) (Size: M, Deps: US-2)

## Dependency Graph

### Level 0
- US-1

### Level 1
- US-2, US-4

### Level 2
- US-3, US-5, US-6

### Level 3
- US-7, US-8

### Level 4
- US-9

## Technical Architecture

### New Components (Proposed)
- `tests/perf/harness.spec.ts` - Playwright scenarios (typing bursts, pointer moves, init, flush)
- `scripts/check_bundle_size.sh|ts` - gzip size check
- `scripts/validate_payload_samples.ts` - schema validation + size caps
