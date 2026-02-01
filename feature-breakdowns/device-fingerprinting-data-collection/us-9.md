# US-9: Semi-Stable & Volatile Signals

**Feature**: Device Fingerprinting Data Collection
**Size**: M
**Phase**: MVP
**Dependencies**: US-1

## Description

Collect semi-stable signals (change occasionally) and volatile signals (change frequently) including timezone, language, battery status, network information, performance metrics, and user preferences.

## Acceptance Criteria

- [ ] Collect timezone and language preferences
- [ ] Collect battery status (mobile devices)
- [ ] Collect network information (connection type, downlink)
- [ ] Collect performance timing metrics
- [ ] Collect user preferences (cookies enabled, DNT, etc.)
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

### Semi-Stable Signals (Tier 4)

- [ ] Get timezone (Intl.DateTimeFormat) (XS)
- [ ] Get language preferences (navigator.languages) (XS)
- [ ] Get screen resolution (already in US-5) (XS)
- [ ] Get cookie/storage enabled status (S)
- [ ] Get Do Not Track setting (XS)

### Volatile Signals (Tier 5)

- [ ] Get battery status (navigator.getBattery) (S)
- [ ] Get network information (navigator.connection) (S)
- [ ] Get performance metrics (performance.timing) (S)
- [ ] Get memory usage (performance.memory) (XS)

- [ ] Build semi-stable and volatile payload (S)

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
- **TC-001**: Timezone detected (America/New_York)
- **TC-002**: Languages detected ([en-US, en])
- **TC-003**: Battery status collected (level: 0.75, charging: false)
- **TC-004**: Network info collected (effectiveType: 4g, downlink: 10)
- **TC-005**: Collection completes in <50ms

### Error Cases
- **TC-010**: Battery API unavailable (desktop browsers)
- **TC-011**: Network information unavailable
- **TC-012**: Performance memory unavailable (non-Chrome)

### Edge Cases
- **TC-020**: Multiple languages configured ([en-US, es-ES, fr-FR])
- **TC-021**: Battery at 0% (device dying)
- **TC-022**: Battery at 100% charging
- **TC-023**: Slow network connection (2G)

### Performance Tests
- **TC-030**: Collection <50ms

### Cross-Platform Tests
- **TC-040**: Desktop (no battery info)
- **TC-041**: Mobile (full battery info)
- **TC-042**: Different timezones
- **TC-043**: Different language preferences

### Additional Coverage (Audit)

- **TC-EX-001**: US-9: Semi-Stable & Volatile Signals works in default configuration without errors.
- **TC-EX-002**: US-9: Semi-Stable & Volatile Signals works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-9: Semi-Stable & Volatile Signals produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-9: Semi-Stable & Volatile Signals throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

```javascript
async function collectSemiStableVolatile() {
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const languages = navigator.languages || [navigator.language];
  const cookiesEnabled = navigator.cookieEnabled;
  const doNotTrack = navigator.doNotTrack;

  let battery = null;
  if (navigator.getBattery) {
    battery = await navigator.getBattery();
  }

  const network = navigator.connection || navigator.mozConnection || navigator.webkitConnection;

  return {
    tier4: {
      timezone,
      languages,
      cookiesEnabled,
      doNotTrack
    },
    tier5: {
      battery: battery ? {
        level: battery.level,
        charging: battery.charging,
        chargingTime: battery.chargingTime,
        dischargingTime: battery.dischargingTime
      } : null,
      network: network ? {
        effectiveType: network.effectiveType,
        downlink: network.downlink,
        rtt: network.rtt
      } : null
    }
  };
}
```

## Related Stories

- Blocked By: US-1
- Blocks: US-10
- Related: US-21 (Anti-Evasion validates signal consistency)
