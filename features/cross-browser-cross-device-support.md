# Cross-Browser and Cross-Device Support (Graceful Degradation) - JavaScript SDK

**Status:** Draft
**Priority:** High
**Owner:** kbio Engineering Team
**Created:** 2026-01-31
**Last Updated:** 2026-01-31

---

## Overview

### Summary

**A compatibility and graceful-degradation layer** that ensures the SDK runs safely across modern browsers (Chrome, Firefox, Safari, Edge) and devices (desktop + mobile) without crashes, while clearly reporting capability availability. This feature addresses privacy restrictions (Safari ITP, Firefox ETP, Brave-like hardening) by detecting blocked APIs, omitting unsupported signals, and falling back to a minimal viable signal set.

### Problem Statement

Browser APIs used for fingerprinting and behavioral capture are inconsistent:

- Some APIs are missing (older browsers)
- Some are intentionally blocked (privacy-focused browsers, enterprise policies)
- Some behave differently (Safari quirks, mobile constraints)

Without a unified strategy, the SDK risks:

- Runtime errors and broken pages
- Inconsistent payloads that confuse backend models
- "Silent failure" where customers think they are protected but are not

### Goals

**Primary Goals:**

1. **Zero-Crash Guarantee**: Unsupported APIs must never throw uncaught errors.
2. **Capability Reporting**: Always include a capability matrix in payloads (what was available and what was not).
3. **Graceful Degradation**: Continue collecting minimal signals when richer APIs are blocked.
4. **Consistent Behavior**: Normalize key differences across browsers (timing, events, visibility, storage).
5. **Fail Secure Options**: Allow customers to choose whether to continue with reduced signals or halt collection/assessment.

**Secondary Goals:**

- Provide a documented browser support matrix and automated test coverage across it.
- Provide runtime warnings (debug mode) when signal quality is degraded.

### Non-Goals

- Supporting legacy browsers outside modern evergreen baselines (e.g., IE)
- Bypassing browser privacy protections

---

## User Stories

### Primary User Story

**As a** frontend developer,
**I want** the SDK to work reliably across Chrome, Firefox, Safari, and Edge,
**So that** I can deploy once without browser-specific bug hunts.

### Additional User Stories

1. **As a** security engineer,
   **I want** visibility into missing/blocked signals,
   **So that** I can interpret risk scores and tune policies appropriately.

---

## Functional Requirements

### Core Functionality

#### 1. Capability Detection

On init, compute a capability matrix:

- storage: localStorage, sessionStorage, indexedDB availability (reported on the wire as `local_storage`, `indexed_db`)
- graphics: canvas, webgl, webgl2 availability
- audio: web audio availability
- network: webrtc availability, resource timing availability, connection API availability
- input: pointer events, touch events, keyboard events
- environment: deviceMemory, hardwareConcurrency, UA-CH availability

Expose internally and attach to payload envelopes:

```json
{
  "capabilities": {
    "browser": { "name": "safari", "version": "17.2" },
    "storage": { "local_storage": true, "indexed_db": false, "reason": "blocked" },
    "graphics": { "canvas": true, "webgl": true, "webgl2": false },
    "audio": { "webaudio": true },
    "network": { "webrtc": false, "resource_timing": true, "connection_api": false },
    "input": { "pointer": true, "touch": true, "keyboard": true }
  }
}
```

Storage detection must be behavioral (not just feature presence):
- Some browsers expose `window.localStorage` but throw on read/write in private mode or under ITP-like restrictions.
- CapabilityManager should attempt a safe read/write/delete test and record failures as `reason: "blocked"` or `reason: "throws"`.

Network capability notes:
- `navigator.connection` (Network Information API) is not available in all browsers (notably Safari); treat it as optional and never crash when missing.

#### 2. Graceful Degradation Policy

Config:
- `compatibility.degradation_policy: 'collect_minimal' | 'collect_standard' | 'halt'`

Rules:
- If `halt`: SDK disables modules whose required APIs are missing and blocks assessments (recommended_action=CHALLENGE).
- If `collect_minimal`: collect only minimal-tier signals and skip advanced signals.
- If `collect_standard`: attempt standard-tier signals where possible; skip blocked ones.

#### 3. Safe API Wrappers

All signal collection must run behind safe wrappers:

- Timeouts on expensive probes
- try/catch with typed error classification
- allowlisted concurrent probes to avoid main-thread stalls

#### 4. Mobile and Touch Support

- Mouse module must switch to gesture/touch capture when pointer/mouse signals are absent.
- Keyboard module must handle mobile virtual keyboards (reduced fidelity) and focus changes.
- Capture visibility transitions reliably (`visibilitychange`, `pagehide`, `freeze` where supported).

---

## Technical Implementation

### Architecture Overview

Add a `CapabilityManager`:

- Computes capability matrix on init and on demand
- Provides `require(...)` checks per module
- Exposes a normalized environment object (browser, platform, device class)

Modules declare requirements:
- device fingerprint: webgl OR canvas (minimal)
- network fingerprint: resource timing (minimal), webrtc (optional)
- mouse: pointer events OR touch events

### Integration Points

**Integration: Device Fingerprinting Data Collection**
- Interaction Type: Extends
- Changes Required: Move raw API calls behind safe wrappers; map signals to tiers.
- Impact Assessment: High
- Backward Compatibility: Improves stability; may reduce signal set in restricted browsers.

**Integration: Network Fingerprinting**
- Interaction Type: Extends
- Changes Required: Gate webrtc probes; mark missing signals in capability matrix.
- Impact Assessment: Medium
- Backward Compatibility: Additive.

**Integration: Keyboard / Mouse Collectors**
- Interaction Type: Extends
- Changes Required: Normalize input events; fallback paths for touch/mobile.
- Impact Assessment: Medium
- Backward Compatibility: Additive.

**Integration: Continuous Risk Scoring API**
- Interaction Type: Depends on
- Changes Required: If degraded severely, assessment should include capability summary and may recommend challenge.
- Impact Assessment: Medium
- Backward Compatibility: Additive.

---

## Edge Cases & Error Scenarios

1. **Safari private browsing blocks IndexedDB**
   - Behavior: Queue falls back to in-memory; capability shows indexedDB=false with reason.
2. **WebGL context creation fails**
   - Behavior: Skip WebGL signals; fallback to canvas-only; mark webgl=false.
3. **Permissions APIs prompt**
   - Behavior: SDK must not trigger permission prompts; avoid permissioned APIs entirely (non-goal).
4. **Browser freezes tab**
   - Behavior: Flush best-effort on `pagehide`; never block unload.
5. **BFCache restore**
   - Behavior: on `pageshow(persisted=true)`, avoid duplicate timers/listeners; recompute capabilities if needed.
6. **Mobile background throttling**
   - Behavior: timers may be clamped; event-mode triggers become more important than strict intervals.

---

## Test Cases

### Unit Tests

**Test: Capability matrix classification**
- Given: mocked environment with missing APIs
- When: CapabilityManager initializes
- Then: capabilities reflect availability and reasons

### Integration Tests

**Test: Module gating**
- Given: webrtc missing
- When: network module starts
- Then: it skips webrtc probes and continues with resource timing probes

### E2E Tests (Cross-Browser)

- Chrome latest (desktop)
- Firefox latest (desktop)
- Safari latest (macOS + iOS)
- Edge latest (desktop)

For each:
- SDK initializes without errors
- At least minimal payload is produced
- Capability matrix matches expected environment

---

## Privacy & Security

- Compatibility logic must not attempt to bypass privacy protections.
- Capability data must be non-PII and used only for model interpretation and debugging.
