# Feature: Domain-Specific Fraud Checks (Quick Commerce + Documents)

**Feature ID**: domain-specific-fraud-checks
**Priority**: High

## Overview

Provide domain-aware detectors and evidence templates ("domain packs") that focus analysis on the fraud patterns customers actually see (e.g., expiry-date edits, altered labels, added worms/rot, edited bank document fields).

## Coverage Notes (What “Complete” Means Here)

This breakdown treats completeness as:
- Feature-specific user stories mapped to the spec’s goals and constraints
- Explicit edge/error scenario coverage (see `test-matrix.md`)
- Deterministic outputs under pinned versions/config
- Security, privacy, and auditability appropriate to the surface area
- Observability suitable for production operations

## Additional Docs

- [Test Matrix (Exhaustive)](test-matrix.md)

## User Stories

### MVP Phase
- [US-1: Detect common refund fraud patterns (expiry-date edits, rotten/worm additions)](us-1.md) (Size: M, Deps: None)
- [US-2: I want document-field tampering checks that produce audit-ready evidence](us-2.md) (Size: S, Deps: None)
- [US-3: Enable/disable specific fraud checks per workflow](us-3.md) (Size: S, Deps: US-1)

### V1 Phase
- [US-4: Configure feature settings per tenant/workflow](us-4.md) (Size: S, Deps: US-1)
- [US-5: Handle errors and safe fallbacks](us-5.md) (Size: M, Deps: US-1)

### V2 Phase
- [US-6: Monitor reliability and regressions](us-6.md) (Size: S, Deps: US-1)
- [US-7: Enforce access controls and auditability](us-7.md) (Size: S, Deps: US-1)

## Dependency Graph

Level 0 (No dependencies):
- US-1

Level 1 (Depends on Level 0):
- US-2+
