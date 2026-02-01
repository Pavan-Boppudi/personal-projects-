# Feature: Privacy, Consent, and Compliance Controls

**Feature ID**: privacy-consent-compliance-controls

## Overview

Cross-cutting privacy-first layer that gates all collection, applies capture-time suppression/redaction, supports opt-out/reset flows, and produces an auditable privacy record on every payload. Implements ETHOS principles: privacy-first, auditability, fail-secure.

## Summary
- **Total User Stories**: 12
- **Total Technical Tasks**: 110+
- **Total Test Cases**: 320+
- **Estimated Complexity**: 10-14 days

## Phase Breakdown
- **MVP**: 7 stories, ~7-9 days
- **V1**: 4 stories, ~3-4 days
- **V2**: 1 story, ~1 day

## User Stories

### MVP Phase

- [US-1: Consent model + set/get consent APIs](us-1.md) (Size: L, Deps: None)
- [US-2: Capture-time suppression and redaction rules](us-2.md) (Size: L, Deps: US-1)
- [US-3: Opt-out / opt-in / reset semantics](us-3.md) (Size: M, Deps: US-1, US-2, Transport)
- [US-4: Data minimization tiers mapping](us-4.md) (Size: M, Deps: US-1)
- [US-5: Per-payload privacy audit record](us-5.md) (Size: S, Deps: US-1, US-2)
- [US-6: Query param allowlist for URL context](us-6.md) (Size: S, Deps: US-2)
- [US-7: Consent persistence hooks](us-7.md) (Size: S, Deps: US-1)

### V1 Phase

- [US-8: Respect DNT/GPC privacy signals](us-8.md) (Size: M, Deps: US-1)
- [US-9: Privacy-safe debugging controls](us-9.md) (Size: S, Deps: Diagnostics)
- [US-10: Suppression route policies](us-10.md) (Size: S, Deps: US-2)
- [US-11: Compliance “proof” hooks](us-11.md) (Size: S, Deps: US-5)

### V2 Phase

- [US-12: Extended tier privacy review guardrails](us-12.md) (Size: M, Deps: US-4)

## Dependency Graph

### Level 0
- US-1

### Level 1
- US-2, US-4, US-5

### Level 2
- US-3, US-6, US-7

### Level 3
- US-8, US-9, US-10, US-11

### Level 4
- US-12

## Technical Architecture

### New Components (Proposed)
- `src/privacy/PrivacyManager.ts` - consent state, tier, gating decisions
- `src/privacy/RedactionEngine.ts` - selector-based suppression + route redaction
- `src/privacy/PrivacySignals.ts` - DNT/GPC detection + policy

### Modified Components (Proposed)
- All collectors: consult `PrivacyManager` at capture time
- Payload builder: attach `privacy` audit block + suppression counters
- Transport: `optOut/reset` clears queue and prevents sending when denied
