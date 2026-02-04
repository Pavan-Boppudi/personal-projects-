# Feature: Evidence Reporting and Explainability

**Feature ID**: evidence-reporting-and-explainability
**Priority**: High

## Overview

Generate an analyst-friendly evidence report for each analysis that explains what is suspicious, why, how confident the system is, and what the recommended next actions are, including optional region highlights and downloadable artifacts.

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
- [US-1: See why an image was flagged, with highlighted suspicious regions](us-1.md) (Size: L, Deps: None)
- [US-2: I want an exportable report that can be attached to a case file](us-2.md) (Size: S, Deps: None)
- [US-3: I want consistent evidence language across analysts and time](us-3.md) (Size: M, Deps: US-1)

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
