# Feature: SDK Distribution and Framework Integrations

**Feature ID**: sdk-distribution-framework-integrations

## Overview

Packaging + compatibility strategy that makes the SDK easy to install and safe across common frameworks (React/Next.js/Angular/Vue/vanilla), including SSR-safe imports and size targets (<100KB gzip target).

## Summary
- **Total User Stories**: 10
- **Total Technical Tasks**: 120+
- **Total Test Cases**: 320+
- **Estimated Complexity**: 8-12 days

## Phase Breakdown
- **MVP**: 6 stories, ~5-7 days
- **V1**: 3 stories, ~2-3 days
- **V2**: 1 story, ~1 day

## User Stories

### MVP Phase

- [US-1: Publish npm package outputs (ESM+CJS+types)](us-1.md) (Size: L, Deps: Build tooling)
- [US-2: SSR-safe imports and init guards](us-2.md) (Size: M, Deps: US-1)
- [US-3: Bundle size + tree-shaking friendliness](us-3.md) (Size: M, Deps: US-1)
- [US-4: CDN build (UMD/IIFE) with SRI + version pinning](us-4.md) (Size: M, Deps: US-1)
- [US-5: Framework integration patterns (React/Next/Angular/Vue/Vanilla)](us-5.md) (Size: S, Deps: US-2)
- [US-6: Multi-instance factory (`createKbio`)](us-6.md) (Size: S, Deps: US-1)

### V1 Phase

- [US-7: Bundler smoke-test matrix](us-7.md) (Size: M, Deps: US-1)
- [US-8: CSP compatibility checklist + tests](us-8.md) (Size: S, Deps: US-1)
- [US-9: Release checklist and provenance](us-9.md) (Size: S, Deps: US-1)

### V2 Phase

- [US-10: Optional “lite” build variant](us-10.md) (Size: M, Deps: US-3)

## Dependency Graph

### Level 0
- US-1

### Level 1
- US-2, US-3, US-4, US-5

### Level 2
- US-6, US-7, US-8, US-9

### Level 3
- US-10

## Technical Architecture

### New/Modified Components (Proposed)
- `package.json` exports map (`main`, `module`, `types`, conditional exports)
- `build/rollup|tsup` config for ESM/CJS + type generation
- `src/core/isBrowser.ts` - shared guard used by init and SSR error messaging
- Optional: `src/core/createKbio.ts` factory for multi-instance testing
