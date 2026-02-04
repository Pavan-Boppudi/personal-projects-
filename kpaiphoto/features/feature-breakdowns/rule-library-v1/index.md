# Feature: Rule Library v1 (Strict Schema + Reliability Classes)

**Feature ID**: rule-library-v1

## Overview

Define the rule catalog, schema, and reliability classes that constrain what the system is allowed to claim. This is the “source of truth” for:
- which rules exist,
- what they mean,
- what conclusions they can support,
- and how they must be represented in outputs (reason codes, explanations, localization requirements).

## Coverage Notes (What “Complete” Means Here)

This breakdown treats completeness as:
- A **strict rule schema** with required fields (no implicit defaults, no TBD).
- Clear **reliability classes** (`FACT[A]`, `FACT[B]`, `GATE[E]`, `IND[C]`, `IND[D]`) and enforcement of what each class is allowed to imply.
- A documented and enforceable **policy surface** (e.g., “no single-signal convictions”, “gates are strict”).
- Archetypes/inheritance rules that reduce repetition without introducing ambiguity.
- Validation tooling and regression checks so rule changes are versioned, reproducible, and audit-friendly.

## Summary

- Total User Stories: 7
- Total Test Cases: 175 in `us-*.md` + additional exhaustive matrix in `test-matrix.md`

## Additional Docs

- [Test Matrix (Exhaustive)](test-matrix.md)
- Related: `features/signal-reliability-and-evidence-grading.md`
- Related: `features/reason-code-taxonomy-and-explanation-library.md`
- Related: `features/forensics-rule-engine-and-rule-library.md`

## User Stories

### MVP Phase
- [US-1: Define and validate the strict rule schema](us-1.md) (Size: L, Deps: None)
- [US-2: Enforce reliability classes and “facts vs inferences” constraints](us-2.md) (Size: L, Deps: US-1)
- [US-3: Support archetypes/inheritance with safe override rules](us-3.md) (Size: M, Deps: US-1)

### V1 Phase
- [US-4: Guarantee explicit defaults and localization requirements per rule](us-4.md) (Size: M, Deps: US-1)
- [US-5: Enforce policy constraints (no single-signal convictions; strict gates)](us-5.md) (Size: M, Deps: US-2)

### V2 Phase
- [US-6: Versioning, compatibility rules, and regression checks for the rule catalog](us-6.md) (Size: M, Deps: US-1)
- [US-7: Provide stable human explanations and next-step guidance per rule](us-7.md) (Size: M, Deps: US-1)

## Dependency Graph

Level 0 (No dependencies):
- US-1

Level 1 (Depends on Level 0):
- US-2, US-3, US-4, US-6, US-7

Level 2 (Depends on Level 1):
- US-5

