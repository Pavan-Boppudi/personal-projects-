# US-5: Screen & Hardware Properties

**Feature**: Device Fingerprinting Data Collection
**Size**: S
**Phase**: MVP
**Dependencies**: US-1

## Description

Collect all screen and hardware-related properties including dimensions, color depth, device pixel ratio, orientation, hardware concurrency, device memory, max touch points, and media device enumeration.

## Acceptance Criteria

- [ ] Collect all screen properties (width, height, colorDepth, pixelDepth, orientation)
- [ ] Collect hardware specs (cores, memory, touch points)
- [ ] Enumerate media devices (cameras, microphones, speakers)
- [ ] Test subpixel rendering characteristics
- [ ] Complete collection in <50ms
- [ ] Return structured raw data

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Extract screen properties (XS)
- [ ] Extract device pixel ratio (XS)
- [ ] Get hardware concurrency (navigator.hardwareConcurrency) (XS)
- [ ] Get device memory (navigator.deviceMemory) (XS)
- [ ] Get max touch points (XS)
- [ ] Enumerate media devices (S)
- [ ] Test subpixel rendering (M)
- [ ] Build hardware signal payload (XS)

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
- **TC-001**: Screen properties extracted (1920x1080, colorDepth: 24)
- **TC-002**: Hardware specs collected (cores: 8, memory: 8GB)
- **TC-003**: Media devices enumerated (2 cameras, 1 microphone)
- **TC-004**: Collection completes in <50ms

### Error Cases
- **TC-010**: Media device enumeration blocked (permissions)
- **TC-011**: deviceMemory unavailable (undefined)
- **TC-012**: Touch points unavailable (desktop)

### Edge Cases
- **TC-020**: Multiple monitors (extended desktop)
- **TC-021**: Screen rotation (portrait to landscape)
- **TC-022**: High DPI displays (devicePixelRatio: 2-3)
- **TC-023**: Virtual machines (unusual core counts)

### Performance Tests
- **TC-030**: Collection <50ms

### Cross-Platform Tests
- **TC-040**: Desktop displays (1080p, 1440p, 4K)
- **TC-041**: Mobile displays (various resolutions)
- **TC-042**: Tablet displays (iPad, Android tablets)

### Additional Coverage (Audit)

- **TC-EX-001**: US-5: Screen & Hardware Properties works in default configuration without errors.
- **TC-EX-002**: US-5: Screen & Hardware Properties works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-5: Screen & Hardware Properties produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-5: Screen & Hardware Properties throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

```javascript
function collectScreenHardware() {
  return {
    screen: {
      width: screen.width,
      height: screen.height,
      availWidth: screen.availWidth,
      availHeight: screen.availHeight,
      colorDepth: screen.colorDepth,
      pixelDepth: screen.pixelDepth,
      devicePixelRatio: window.devicePixelRatio,
      orientation: screen.orientation?.type || null
    },
    hardware: {
      cores: navigator.hardwareConcurrency || null,
      memory: navigator.deviceMemory || null,
      maxTouchPoints: navigator.maxTouchPoints || 0
    }
  };
}
```

## Related Stories

- Blocked By: US-1
- Blocks: US-10
