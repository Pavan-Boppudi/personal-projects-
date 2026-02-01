# US-8: Monotonic Signals Collection

**Feature**: Device Fingerprinting Data Collection
**Size**: S
**Phase**: MVP
**Dependencies**: US-1

## Description

Collect monotonic signals (signals that can only increase over time) including OS version, browser version, WebGL version, and other API versions. These signals are stable and help track legitimate software updates vs. spoofing attempts.

## Acceptance Criteria

- [ ] Collect OS version from User-Agent and navigator.platform
- [ ] Collect browser version and build number
- [ ] Collect WebGL version and shading language version
- [ ] Collect API version numbers (IndexedDB, Service Worker, etc.)
- [ ] Complete collection in <20ms
- [ ] Return structured raw data

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Parse User-Agent for OS and browser version (S)
- [ ] Extract navigator properties (platform, oscpu, buildID) (XS)
- [ ] Get WebGL version (if available) (XS)
- [ ] Get API version numbers (S)
- [ ] Build monotonic signals payload (XS)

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
- **TC-001**: OS version extracted (Windows 10, macOS 14.2, etc.)
- **TC-002**: Browser version extracted (Chrome 120.0.6099.129)
- **TC-003**: WebGL version extracted (WebGL 2.0)
- **TC-004**: Collection completes in <20ms

### Error Cases
- **TC-010**: User-Agent unavailable (returns null)
- **TC-011**: buildID unavailable (Firefox-specific property)

### Edge Cases
- **TC-020**: Spoofed User-Agent (still collect, backend validates)
- **TC-021**: Custom User-Agent (non-standard format)

### Cross-Platform Tests
- **TC-030**: Windows User-Agent parsing
- **TC-031**: macOS User-Agent parsing
- **TC-032**: Linux User-Agent parsing
- **TC-033**: Mobile User-Agent parsing

### Additional Coverage (Audit)

- **TC-EX-001**: US-8: Monotonic Signals Collection works in default configuration without errors.
- **TC-EX-002**: US-8: Monotonic Signals Collection works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-8: Monotonic Signals Collection produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-8: Monotonic Signals Collection throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-8: Monotonic Signals Collection stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-8: Monotonic Signals Collection (no DOM text, no clipboard, no secrets).

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

```javascript
function collectMonotonicSignals() {
  return {
    userAgent: navigator.userAgent,
    platform: navigator.platform,
    oscpu: navigator.oscpu || null,
    buildID: navigator.buildID || null,
    browserVersion: parseBrowserVersion(navigator.userAgent),
    osVersion: parseOSVersion(navigator.userAgent)
  };
}
```

## Related Stories

- Blocked By: US-1
- Blocks: US-10
- Related: US-21 (Anti-Evasion - validates User-Agent consistency)
