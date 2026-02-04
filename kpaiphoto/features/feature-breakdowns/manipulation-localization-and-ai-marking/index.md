# Feature: Manipulation Localization and AI Marking (Exact Edited Region)

**Feature ID**: manipulation-localization-and-ai-marking
**Priority**: Critical

## Overview

Produce **exact edited-region localization** for tampered images (pixel mask + regions) and produce **global AI-generation** classification for fully synthetic images, with calibrated probabilities and human-readable explanations.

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
- [US-1: See exactly which part of the image appears edited and how confident we are](us-1.md) (Size: M, Deps: None)
- [US-2: Calibrate thresholds so "auto actions" only happen at extremely high confidence](us-2.md) (Size: S, Deps: None)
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
