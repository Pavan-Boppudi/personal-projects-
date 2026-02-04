# Feature: Model Training, Calibration, and Serving (Production ML Stack)

**Feature ID**: model-training-calibration-and-serving
**Priority**: High

## Overview

Define how KaiDetect trains, calibrates, versions, serves, and rolls back ML models used for AI-generation detection, AI-edit detection, and manipulation localization, with strict regression gates and workflow-specific probability calibration.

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
- [US-1: I want stable behavior with explicit versioning and evidence](us-1.md) (Size: M, Deps: None)
- [US-2: I want clear controls over training data usage](us-2.md) (Size: S, Deps: None)
- [US-3: Configure feature settings per tenant/workflow](us-3.md) (Size: S, Deps: US-1)

### V1 Phase
- [US-4: Handle errors and safe fallbacks](us-4.md) (Size: M, Deps: US-1)
- [US-5: Monitor reliability and regressions](us-5.md) (Size: S, Deps: US-1)

### V2 Phase
- [US-6: Enforce access controls and auditability](us-6.md) (Size: S, Deps: US-1)
- [US-7: Use the UI accessibly](us-7.md) (Size: M, Deps: US-1)

## Dependency Graph

Level 0 (No dependencies):
- US-1

Level 1 (Depends on Level 0):
- US-2+
