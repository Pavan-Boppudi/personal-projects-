# Feature: Analyst Review Console (Triage + Case Linking)

**Feature ID**: analyst-review-console
**Priority**: Medium

## Overview

Provide a lightweight web console for analysts and managers to review flagged analyses, view evidence, record outcomes/overrides, and export audit information.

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
- [US-1: Review flagged cases with evidence and record my decision](us-1.md) (Size: M, Deps: None)
- [US-2: I want dashboards and filters to monitor volumes and outcomes](us-2.md) (Size: S, Deps: None)

### V1 Phase
- [US-3: Export an audit-ready report for a case](us-3.md) (Size: S, Deps: US-1)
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
