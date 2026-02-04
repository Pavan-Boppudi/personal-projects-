# Feature: Policy Simulator and Threshold Tuning (Cost Curves, Guardrails)

**Feature ID**: policy-simulator-and-threshold-tuning
**Priority**: Medium

## Overview

Provide tools and reports to tune thresholds safely per workflow, using calibrated probabilities, cost curves, and guardrails to avoid harmful false positives.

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

### V1 Phase
- [US-3: Monitor reliability and regressions](us-3.md) (Size: S, Deps: US-1)
- [US-4: Enforce access controls and auditability](us-4.md) (Size: S, Deps: US-1)
- [US-5: Use the UI accessibly](us-5.md) (Size: M, Deps: US-1)

### V2 Phase
- [US-6: Supporting capability 1](us-6.md) (Size: M, Deps: US-1)
- [US-7: Supporting capability 2](us-7.md) (Size: M, Deps: US-1)

## Dependency Graph

Level 0 (No dependencies):
- US-1

Level 1 (Depends on Level 0):
- US-2+
