# Feature: Image Intake and Analysis API

**Feature ID**: analysis-api
**Priority**: Critical

## Overview

Provide a stable, versioned API to submit an image for analysis and receive a structured result (risk score, classification, evidence summary, and audit metadata) suitable for refund/claims/KYC workflows.

## Coverage Notes (What “Complete” Means Here)

This breakdown treats completeness as:
- Intake works via **upload** and **URL ingestion** with strict validation and abuse defenses.
- Processing supports **async** (queue + polling) and optional **sync** (low-latency) paths with deterministic, versioned outputs.
- Outputs separate **facts** vs **inferences** and include evidence/reliability metadata.
- Errors are stable, documented, and safe (no sensitive internal leaks).
- Strong tenant isolation: authn/authz, RBAC (where applicable), rate limits, and audit-friendly metadata.

## Summary

- Total User Stories: 7
- Total Technical Tasks: ~90 (varies by implementation choices)
- Total Test Cases: 175 in `us-*.md` + additional exhaustive matrix in `test-matrix.md`

## Additional Docs

- [Test Matrix (Exhaustive)](test-matrix.md)

## User Stories

### MVP Phase
- [US-1: Submit an image via upload and receive an analysis result](us-1.md) (Size: L, Deps: None)
- [US-2: Submit an image via URL ingestion safely (SSRF/abuse resistant)](us-2.md) (Size: L, Deps: US-1)
- [US-3: Support async execution (queue lifecycle + polling/webhooks)](us-3.md) (Size: L, Deps: US-1)

### V1 Phase
- [US-4: Return a deterministic, versioned result contract (facts vs inferences)](us-4.md) (Size: M, Deps: US-1)
- [US-5: Provide stable error codes and safe failure modes](us-5.md) (Size: M, Deps: US-1)

### V2 Phase
- [US-6: Enforce tenant isolation, auth, and rate limits](us-6.md) (Size: M, Deps: US-1)
- [US-7: Handle low-evidence inputs and boundary conditions predictably](us-7.md) (Size: M, Deps: US-1)

## Dependency Graph

Level 0 (No dependencies):
- US-1

Level 1 (Depends on Level 0):
- US-2, US-3, US-4, US-5, US-6, US-7
