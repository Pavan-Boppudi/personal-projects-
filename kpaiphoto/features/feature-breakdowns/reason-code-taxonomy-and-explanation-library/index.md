# Feature: Reason Code Taxonomy and Explanation Library (Human-Readable "Why")

**Feature ID**: reason-code-taxonomy-and-explanation-library
**Priority**: High

## Overview

Define a stable taxonomy of reason codes (rules, ML drivers, quality/laundering signals) and a corresponding explanation library that produces consistent, plain-language narratives for analysts and customers.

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
- [US-1: Configure feature settings per tenant/workflow](us-1.md) (Size: S, Deps: None)
- [US-2: Handle errors and safe fallbacks](us-2.md) (Size: M, Deps: None)
- [US-3: Monitor reliability and regressions](us-3.md) (Size: S, Deps: US-1)

### V1 Phase
- [US-4: Enforce access controls and auditability](us-4.md) (Size: S, Deps: US-1)
- [US-5: Use the UI accessibly](us-5.md) (Size: M, Deps: US-1)

### V2 Phase
- [US-6: Stay within time and resource budgets](us-6.md) (Size: M, Deps: US-1)
- [US-7: Supporting capability 1](us-7.md) (Size: M, Deps: US-1)

## Dependency Graph

Level 0 (No dependencies):
- US-1

Level 1 (Depends on Level 0):
- US-2+
