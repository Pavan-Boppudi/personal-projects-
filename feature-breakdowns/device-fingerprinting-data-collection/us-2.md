# US-2: Canvas Fingerprinting

**Feature**: Device Fingerprinting Data Collection
**Size**: M
**Phase**: MVP
**Dependencies**: US-1

## Description

Collect comprehensive Canvas-based device signals including full pixel data (not just hashes), text rendering metrics, individual glyph signatures, and rendering performance characteristics. Canvas fingerprinting exploits subtle differences in how browsers and GPUs render graphics.

## Acceptance Criteria

- [ ] Collect full canvas image data (data URL + raw pixel array)
- [ ] Capture text rendering metrics (bounding box, glyph widths)
- [ ] Generate individual character signatures for all rendered glyphs
- [ ] Measure canvas rendering performance
- [ ] Handle canvas API unavailability gracefully
- [ ] Detect canvas fingerprinting poisoning/randomization
- [ ] Complete collection in <100ms
- [ ] Return structured raw data (no hash generation)

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Canvas Setup & Basic Rendering

- [ ] Create canvas element (XS)
  - Create 300x150 canvas (standard size)
  - Get 2D rendering context
  - Set canvas attributes for consistency

- [ ] Implement text rendering test (S)
  - Render "kbio fingerprint test 🔒" in multiple fonts
  - Use various font sizes, weights, styles
  - Apply text effects (shadow, gradient, rotation)

- [ ] Implement geometric shape rendering (S)
  - Draw rectangles, circles, bezier curves
  - Apply gradients, shadows, patterns
  - Test anti-aliasing variations

### Full Pixel Data Extraction

- [ ] Extract canvas as data URL (XS)
  - `canvas.toDataURL('image/png')`
  - Capture full base64 encoded image

- [ ] Extract raw pixel array (S)
  - Get image data with `getImageData()`
  - Extract first 1000 pixels as RGBA values
  - Store as number array for transmission

- [ ] Calculate pixel checksum (XS)
  - Simple checksum for quick comparison
  - Not for fingerprinting, just metadata

### Text Metrics Collection

- [ ] Measure text bounding box (S)
  - `measureText()` for rendered string
  - Capture actualBoundingBox* properties
  - Record width, ascent, descent

- [ ] Measure individual character widths (M)
  - Render each character individually
  - Measure width for A-Z, a-z, 0-9, symbols
  - Capture subpixel precision variations

- [ ] Create glyph pixel signatures (M)
  - Render each character to separate canvas
  - Extract first 100 pixels per character
  - Store character → pixel array mapping

### Rendering Performance

- [ ] Measure canvas rendering time (XS)
  - Start timer before rendering
  - End timer after `toDataURL()`
  - Record total rendering duration

- [ ] Measure individual operation times (S)
  - Time text rendering separately
  - Time shape rendering separately
  - Time image data extraction

### Canvas Capabilities Detection

- [ ] Detect supported canvas features (S)
  - Check for 2D context support
  - Check for WebP/AVIF image format support
  - Check for modern canvas APIs (ellipse, path2D)

- [ ] Test canvas API availability (XS)
  - Feature detection before usage
  - Return null if canvas unavailable
  - Log availability for debugging

### Anti-Poisoning Detection

- [ ] Detect canvas randomization (M)
  - Render same content 3 times
  - Compare pixel arrays
  - Flag if outputs differ (poisoning detected)

- [ ] Detect inconsistencies (S)
  - Check if text metrics match pixel data
  - Validate bounding box against actual pixels
  - Flag suspicious mismatches

### Data Structuring

- [ ] Build canvas signal payload (S)
  - Organize all collected data into structured object
  - Include metadata (render time, poisoning flags)
  - Ensure JSON serializable

## Test Cases

### Happy Path

- **TC-001**: Canvas renders and extracts full pixel data
  - Given: Browser with Canvas support
  - When: Canvas collector executes
  - Then: Returns data URL and 1000-element pixel array

- **TC-002**: Text metrics captured successfully
  - Given: Text "kbio test" rendered
  - When: Metrics extracted
  - Then: Returns width, bounding box with subpixel precision

- **TC-003**: Individual glyph signatures collected
  - Given: Characters A-Z rendered individually
  - When: Glyph signatures extracted
  - Then: Returns 26 character objects with pixel signatures

- **TC-004**: Canvas rendering completes within performance budget
  - Given: Standard device
  - When: Canvas collection runs
  - Then: Completes in <100ms

### Error Cases

- **TC-010**: Canvas unavailable (ancient browser)
  - Given: Browser without Canvas support
  - When: Canvas collector attempts collection
  - Then: Returns null, no exceptions thrown

- **TC-011**: Canvas context creation fails
  - Given: getContext('2d') returns null
  - When: Canvas collector runs
  - Then: Returns null, logs warning

- **TC-012**: toDataURL() fails (security error)
  - Given: Canvas tainted with cross-origin data
  - When: toDataURL() called
  - Then: Catches security exception, returns partial data

- **TC-013**: getImageData() fails (security error)
  - Given: Canvas tainted
  - When: getImageData() called
  - Then: Catches exception, returns data URL only (not pixels)

### Edge Cases

- **TC-020**: Canvas with very long text string
  - Given: Text string 10,000 characters
  - When: Rendered and measured
  - Then: Handles gracefully, truncates if needed, completes in budget

- **TC-021**: Canvas with emoji and unicode characters
  - Given: Text "🔒🎨🌍" with mixed unicode
  - When: Rendered and measured
  - Then: Renders correctly, captures metrics

- **TC-022**: Canvas in headless browser
  - Given: Headless Chrome
  - When: Canvas rendered
  - Then: Renders successfully, may have different pixel output

- **TC-023**: Canvas in high DPI display
  - Given: Device with devicePixelRatio 2
  - When: Canvas rendered
  - Then: Accounts for pixel ratio, adjusts coordinates

- **TC-024**: Canvas with special fonts (emoji, icon fonts)
  - Given: Rendered with "Segoe UI Emoji" font
  - When: Metrics collected
  - Then: Captures emoji-specific rendering characteristics

### Performance Tests

- **TC-030**: Canvas collection completes in <100ms on modern device
  - Given: i5 CPU, modern browser
  - When: Full canvas collection runs
  - Then: Total time <100ms

- **TC-031**: Canvas collection completes in <200ms on low-end device
  - Given: Older mobile device
  - When: Canvas collection runs
  - Then: Total time <200ms (or aborts via circuit breaker)

- **TC-032**: Canvas memory usage is minimal
  - Given: Canvas collector runs
  - When: Memory measured
  - Then: <5MB memory usage

- **TC-033**: Multiple canvas collections don't leak memory
  - Given: Canvas collected 100 times
  - When: Memory measured after each run
  - Then: Memory stable, no leaks

### Security Tests

- **TC-040**: Canvas poisoning detected (randomization extension)
  - Given: Canvas Defender or similar extension active
  - When: Same content rendered 3 times
  - Then: Detects variation, sets poisoning flag to true

- **TC-041**: Canvas with tainted data handled safely
  - Given: Canvas includes cross-origin image
  - When: Data extraction attempted
  - Then: Catches security exception, returns safe partial data

- **TC-042**: Large payload size limited
  - Given: Canvas generates >10MB data URL
  - When: Data collected
  - Then: Truncates or compresses to reasonable size

### Accessibility Tests

- **TC-050**: Canvas collection doesn't affect screen readers
  - Given: Screen reader active
  - When: Canvas rendered off-screen
  - Then: No impact on accessibility tree

- **TC-051**: Canvas collection doesn't block user interaction
  - Given: User clicking/typing during collection
  - When: Canvas rendering
  - Then: No input blocking, renders in background

### Cross-Platform Tests

- **TC-060**: Canvas rendering on Chrome produces consistent output
  - Given: Chrome 120 on macOS vs Windows
  - When: Same content rendered
  - Then: Pixel output nearly identical (minor OS font differences acceptable)

- **TC-061**: Canvas rendering on Firefox differs from Chrome
  - Given: Same test pattern
  - When: Rendered on Firefox vs Chrome
  - Then: Detectable pixel differences (expected browser variation)

- **TC-062**: Canvas rendering on Safari with ITP restrictions
  - Given: Safari 17 with Intelligent Tracking Prevention
  - When: Canvas rendered
  - Then: Works normally, ITP doesn't affect Canvas

- **TC-063**: Canvas rendering on mobile browsers
  - Given: Chrome Android or Safari iOS
  - When: Canvas collected
  - Then: Successful collection, mobile-specific rendering characteristics

- **TC-064**: Canvas rendering with GPU acceleration disabled
  - Given: Browser with GPU blacklisted
  - When: Canvas rendered
  - Then: Falls back to CPU rendering, different pixel output

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

### Canvas Rendering Pattern
```javascript
function collectCanvasSignals() {
  const canvas = document.createElement('canvas');
  canvas.width = 300;
  canvas.height = 150;

  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const startTime = performance.now();

  // Text rendering with variations
  ctx.textBaseline = 'alphabetic';
  ctx.font = '16px Arial';
  ctx.fillStyle = '#f60';
  ctx.fillRect(10, 10, 50, 50);
  ctx.fillStyle = '#069';
  ctx.font = '14px "Times New Roman"';
  ctx.fillText('kbio fingerprint test 🔒', 2, 15);
  ctx.font = '20px Georgia';
  ctx.fillText('CANVAS', 4, 45);

  // Geometric shapes
  ctx.strokeStyle = 'rgba(100, 200, 0, 0.5)';
  ctx.arc(50, 50, 20, 0, Math.PI * 2);
  ctx.stroke();

  // Extract full data
  const dataURL = canvas.toDataURL('image/png');
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const pixelArray = Array.from(imageData.data).slice(0, 1000);

  // Text metrics
  const textMetrics = ctx.measureText('kbio fingerprint test');

  const renderTime = performance.now() - startTime;

  return {
    dataURL,
    pixelArray,
    renderTime,
    textMetrics: {
      width: textMetrics.width,
      actualBoundingBoxLeft: textMetrics.actualBoundingBoxLeft,
      actualBoundingBoxRight: textMetrics.actualBoundingBoxRight,
      actualBoundingBoxAscent: textMetrics.actualBoundingBoxAscent,
      actualBoundingBoxDescent: textMetrics.actualBoundingBoxDescent
    }
  };
}
```

### Glyph Signature Collection
```javascript
function collectGlyphSignatures() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const glyphs = [];

  for (const char of chars) {
    const canvas = document.createElement('canvas');
    canvas.width = 50;
    canvas.height = 50;
    const ctx = canvas.getContext('2d');

    ctx.font = '16px Arial';
    ctx.fillText(char, 10, 30);

    const metrics = ctx.measureText(char);
    const imageData = ctx.getImageData(0, 0, 50, 50);
    const pixels = Array.from(imageData.data).slice(0, 100);

    glyphs.push({
      char,
      width: metrics.width,
      pixelSignature: pixels
    });
  }

  return glyphs;
}
```

### Poisoning Detection
```javascript
function detectCanvasPoisoning() {
  const samples = [];

  for (let i = 0; i < 3; i++) {
    const dataURL = renderStandardCanvas();
    samples.push(dataURL);
  }

  // Check if all samples are identical
  const allIdentical = samples.every(s => s === samples[0]);

  return {
    poisoned: !allIdentical,
    variance: new Set(samples).size
  };
}
```

### Performance Optimization
- Use single canvas for multiple tests (avoid DOM thrashing)
- Render off-screen (don't append to document)
- Extract pixel data in chunks if needed
- Use Web Worker for heavy computation (future enhancement)

## Related Stories

- Blocked By: US-1 (SDK Core)
- Blocks: US-10 (Payload Serialization)
- Related: US-21 (Anti-Evasion Detection), US-23 (Web Workers)
