# US-6: Font Detection

**Feature**: Device Fingerprinting Data Collection
**Size**: M
**Phase**: MVP
**Dependencies**: US-1

## Description

Detect installed fonts by rendering 500+ font families and measuring their rendering metrics (width, height, bounding box, character widths). Font detection provides stable software-based signals that vary across devices based on installed fonts.

## Acceptance Criteria

- [ ] Test 500+ font families for availability
- [ ] Measure rendering metrics for each detected font
- [ ] Capture individual character widths for each font
- [ ] Calculate per-font rendering signatures
- [ ] Complete collection in <200ms
- [ ] Return structured raw data (individual font measurements)

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Define comprehensive font list (500+ families) (S)
- [ ] Implement font detection via canvas rendering (M)
- [ ] Measure text metrics for each font (M)
- [ ] Capture individual character widths (M)
- [ ] Optimize performance (batch rendering) (S)
- [ ] Build font signal payload (S)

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
- **TC-001**: Common fonts detected (Arial, Times, Courier)
- **TC-002**: System-specific fonts detected (Segoe UI on Windows, SF Pro on Mac)
- **TC-003**: 500+ fonts tested in <200ms
- **TC-004**: Character widths captured for all detected fonts

### Error Cases
- **TC-010**: Canvas unavailable (falls back to null)
- **TC-011**: Font measurement timeout (circuit breaker)

### Edge Cases
- **TC-020**: Zero fonts detected (highly restricted browser)
- **TC-021**: All 500 fonts detected (designer workstation)
- **TC-022**: Fonts with special characters (emoji fonts)
- **TC-023**: Variable fonts (modern font technology)

### Performance Tests
- **TC-030**: Font detection <200ms for 500 fonts
- **TC-031**: Memory usage <15MB during detection

### Cross-Platform Tests
- **TC-040**: Windows fonts (Segoe UI, Calibri, Consolas)
- **TC-041**: macOS fonts (SF Pro, Helvetica Neue)
- **TC-042**: Linux fonts (Liberation, DejaVu)
- **TC-043**: Mobile fonts (Roboto, SF Compact)

### Additional Coverage (Audit)

- **TC-EX-001**: US-6: Font Detection works in default configuration without errors.
- **TC-EX-002**: US-6: Font Detection works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-6: Font Detection produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-6: Font Detection throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

```javascript
const fontList = [
  'Arial', 'Verdana', 'Helvetica', 'Times New Roman', 'Georgia',
  'Courier New', 'Trebuchet MS', 'Comic Sans MS', 'Impact',
  'Segoe UI', 'Calibri', 'Cambria', 'Consolas',
  'SF Pro Display', 'Helvetica Neue', 'Lucida Grande',
  // ... 490+ more fonts
];

function detectFonts() {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const testString = 'The quick brown fox';
  const baseFonts = ['monospace', 'sans-serif', 'serif'];

  const fontMeasurements = [];

  for (const font of fontList) {
    const detected = isFontAvailable(ctx, font, baseFonts, testString);
    if (detected) {
      const metrics = measureFont(ctx, font, testString);
      fontMeasurements.push({
        family: font,
        ...metrics
      });
    }
  }

  return { fontMeasurements };
}
```

## Related Stories

- Blocked By: US-1
- Blocks: US-10
- Related: US-23 (Web Workers for async font detection)
