# SDK Distribution and Framework Integrations - JavaScript SDK

**Status:** Draft
**Priority:** High
**Owner:** kbio Engineering Team
**Created:** 2026-01-31
**Last Updated:** 2026-01-31

---

## Overview

### Summary

**A plug-and-play packaging strategy** that makes the kbio Web SDK easy to install, small (<100KB gzipped target), and safe to use across common frameworks (React, Next.js, Angular, Vue, vanilla). This feature is the "front door" of developer experience: installation, import style, bundler compatibility, and minimal initialization patterns.

### Problem Statement

Even a great SDK fails if developers struggle to install it or it breaks builds:

- ESM/CJS mismatch
- tree-shaking issues
- SSR environments (Next.js) accessing `window`
- bloated bundle size and slow startup

### Goals

**Primary Goals:**

1. Provide `npm install @kbio/web-sdk` distribution with TypeScript types.
2. Support ESM and CJS builds; safe for modern bundlers.
3. Support a CDN build for quick trials.
4. Be SSR-safe (no window access until init).
5. Keep bundle size within ETHOS/PRD targets (<100KB compressed).

### Non-Goals

- Providing framework-specific UI components (the SDK is headless)

---

## User Stories

### Primary User Story

**As a** frontend developer,
**I want** to install and initialize kbio in minutes in my framework,
**So that** I can ship continuous trust quickly without refactors.

---

## Functional Requirements

### Core Functionality

#### 1. Package Outputs

Deliver:
- ESM build (`module`)
- CJS build (`main`)
- Type declarations (`types`)
- Optional UMD/IIFE build for CDN usage

CDN requirements (security):
- CDN URL must be version-pinned (no `latest` in production).
- Publish Subresource Integrity (SRI) hashes for CDN artifacts.
- Recommend self-hosting for high-security customers.
- SDK must be CSP-friendly (no `eval`, no inline script requirements).

#### 2. SSR Safety

- Importing the SDK must not touch browser globals.
- Collectors start only after `kbio.init(...)`.
- Provide a no-op shim behavior when init is called in non-browser contexts (throws with clear message by default).

#### 3. Framework Integration Guidance (Docs + Examples)

Provide documented patterns (in docs repo later), but feature requirements include:

- React: initialize once (e.g., in `useEffect`), avoid re-init on re-render
- Next.js: initialize client-side only
- Angular/Vue: initialize in app bootstrap
- Vanilla: script tag init

---

## Technical Implementation

### Architecture Overview

- Core SDK is framework-agnostic.
- Provide optional tiny helper exports:
  - `isBrowser()`
  - `createKbio()` factory (for multi-instance testing environments)

### Integration Points

**Integration: SDK Configuration & Initialization**
- Interaction Type: Depends on
- Changes Required: ensure init validates environment; errors are actionable.
- Impact Assessment: Medium

**Integration: Cross-Browser Support**
- Interaction Type: Depends on
- Changes Required: capability matrix feeds warnings and docs.
- Impact Assessment: Low

---

## Test Cases

**Test: Import does not access window**
- Given: node environment
- When: require/import @kbio/web-sdk
- Then: no ReferenceError; module loads

**Test: Init in SSR throws helpful error**
- Given: node environment
- When: kbio.init(...)
- Then: throws "kbio.init must be called in a browser environment"

---

## Accessibility

- The SDK is headless and must not alter user input behavior.
- Packaging/runtime must not require intrusive patterns (no global `preventDefault`, no UI overlays).
