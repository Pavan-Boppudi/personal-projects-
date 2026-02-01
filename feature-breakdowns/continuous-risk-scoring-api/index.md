# Feature: Continuous Risk Scoring API (Client)

**Feature ID**: continuous-risk-scoring-api

## Overview

Promise-based APIs for requesting real-time risk decisions from the backend, with caching, in-flight dedupe, and fail-secure error semantics. This feature bridges collection → decisioning without moving scoring into the browser.

## Summary
- **Total User Stories**: 9
- **Total Technical Tasks**: 75+
- **Total Test Cases**: 240+
- **Estimated Complexity**: 6-10 days

## Phase Breakdown
- **MVP**: 5 stories, ~4-6 days
- **V1**: 3 stories, ~2-3 days
- **V2**: 1 story, ~1 day

## User Stories

### MVP Phase

- [US-1: Fetch current session risk score](us-1.md) (Size: M, Deps: Init + Identity + Transport)
- [US-2: Support `forceFlush` for action scoring](us-2.md) (Size: M, Deps: US-1)
- [US-3: Caching, TTL, and in-flight request dedupe](us-3.md) (Size: M, Deps: US-1)
- [US-4: Consistent error + recommended_action model](us-4.md) (Size: S, Deps: US-1)
- [US-5: Explainability fields](us-5.md) (Size: M, Deps: US-1)

### V1 Phase

- [US-6: Optional `onAssessment` subscription](us-6.md) (Size: S, Deps: US-1, US-3)
- [US-7: Circuit breaker and retry semantics](us-7.md) (Size: M, Deps: US-1)
- [US-8: Auth and environment hardening](us-8.md) (Size: S, Deps: US-1)

### V2 Phase

- [US-9: Assessment request idempotency](us-9.md) (Size: M, Deps: US-1, Transport)

## Dependency Graph

### Level 0
- US-1

### Level 1
- US-2, US-3, US-4, US-5

### Level 2
- US-6, US-7, US-8

### Level 3
- US-9

## Technical Architecture

### New Components (Proposed)
- `src/assessment/AssessmentClient.ts` - request building, auth, timeouts, retries
- `src/assessment/AssessmentCache.ts` - TTL cache + in-flight coalescing
- `src/assessment/AssessmentErrors.ts` - structured error model + recommended actions

### Modified Components (Proposed)
- `src/core/SDK.ts` - exports `getRiskScore()`, `getAssessment()`, optional `onAssessment()`
- `src/transport/Transport.ts` - exposes `flush()` used by `forceFlush`
- `src/privacy/PrivacyManager.ts` - gates assessments when consent required/denied
- `src/identity/IdentityManager.ts` - provides identity context for assessment requests
