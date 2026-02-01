# US-7: Browser Features & Plugins

**Feature**: Device Fingerprinting Data Collection
**Size**: M
**Phase**: MVP
**Dependencies**: US-1

## Description

Collect comprehensive browser feature detection data including supported APIs (200+), installed plugins, browser extensions (where accessible), security features, and browser capabilities. This provides software-based signals that identify browser configuration.

## Acceptance Criteria

- [ ] Detect 200+ browser APIs and features
- [ ] Enumerate installed plugins
- [ ] Detect accessible browser extensions
- [ ] Identify security features (CSP, permissions API)
- [ ] Test Service Worker support
- [ ] Complete collection in <100ms
- [ ] Return structured raw data

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Define comprehensive API list (200+ features) (S)
- [ ] Implement feature detection for each API (M)
- [ ] Enumerate navigator.plugins (S)
- [ ] Detect browser extensions via known artifacts (M)
- [ ] Test security features availability (S)
- [ ] Check Service Worker/Web Worker support (XS)
- [ ] Build browser features payload (S)

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Happy Path
- **TC-001**: 200+ APIs tested (fetch, WebRTC, IndexedDB, etc.)
- **TC-002**: Plugins enumerated (PDF viewer, Flash if present)
- **TC-003**: Extensions detected (ad blockers, password managers)
- **TC-004**: Collection completes in <100ms

### Error Cases
- **TC-010**: Plugin enumeration blocked (privacy settings)
- **TC-011**: Navigator properties unavailable

### Edge Cases
- **TC-020**: Brave browser (aggressive privacy protection)
- **TC-021**: Tor Browser (fingerprinting resistance)
- **TC-022**: Enterprise browser (restricted features)

### Cross-Platform Tests
- **TC-030**: Chrome (most APIs available)
- **TC-031**: Firefox (some API differences)
- **TC-032**: Safari (restricted features)

### Additional Coverage (Audit)

- **TC-EX-001**: US-7: Browser Features & Plugins works in default configuration without errors.
- **TC-EX-002**: US-7: Browser Features & Plugins works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-7: Browser Features & Plugins produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-7: Browser Features & Plugins throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-7: Browser Features & Plugins stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-7: Browser Features & Plugins (no DOM text, no clipboard, no secrets).

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

```javascript
const apiList = [
  'fetch', 'WebSocket', 'WebRTC', 'IndexedDB', 'localStorage',
  'sessionStorage', 'ServiceWorker', 'SharedWorker', 'WebWorker',
  'Notification', 'Geolocation', 'Battery', 'Bluetooth', 'USB',
  'WebGL', 'WebGL2', 'WebGPU', 'WebAssembly', 'WebXR',
  // ... 180+ more APIs
];

function detectBrowserFeatures() {
  const features = {};

  for (const api of apiList) {
    features[api] = isAPIAvailable(api);
  }

  const plugins = Array.from(navigator.plugins || []).map(p => ({
    name: p.name,
    description: p.description,
    filename: p.filename
  }));

  return { features, plugins };
}
```

## Related Stories

- Blocked By: US-1
- Blocks: US-10
