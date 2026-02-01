# US-3: WebGL Fingerprinting

**Feature**: Device Fingerprinting Data Collection
**Size**: M
**Phase**: MVP
**Dependencies**: US-1

## Description

Collect comprehensive WebGL-based GPU signals including renderer details, vendor information, all WebGL parameters (100+), supported extensions, and 3D rendering test results with full pixel data. WebGL fingerprinting provides highly stable hardware-based signals.

## Acceptance Criteria

- [ ] Extract GPU renderer and vendor (masked and unmasked)
- [ ] Collect all 100+ WebGL parameters with actual values
- [ ] Enumerate all supported WebGL extensions
- [ ] Perform 3D rendering test and capture full pixel data
- [ ] Support both WebGL 1.0 and WebGL 2.0
- [ ] Handle WebGL unavailability gracefully
- [ ] Complete collection in <150ms
- [ ] Return structured raw data (no hash generation)

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### WebGL Context Creation

- [ ] Create WebGL context (S)
  - Try WebGL 2.0 first, fallback to WebGL 1.0
  - Handle context creation failure
  - Set context attributes for consistency

- [ ] Detect WebGL support level (XS)
  - Check WebGL 1.0 vs 2.0
  - Determine capabilities
  - Log support level

### GPU Information Extraction

- [ ] Extract masked GPU information (XS)
  - Get RENDERER
  - Get VENDOR
  - Get VERSION
  - Get SHADING_LANGUAGE_VERSION

- [ ] Extract unmasked GPU information (S)
  - Use WEBGL_debug_renderer_info extension
  - Get UNMASKED_RENDERER_WEBGL
  - Get UNMASKED_VENDOR_WEBGL
  - Handle extension unavailability

### WebGL Parameters Collection

- [ ] Collect all numeric parameters (M)
  - MAX_TEXTURE_SIZE
  - MAX_RENDERBUFFER_SIZE
  - MAX_VIEWPORT_DIMS
  - MAX_VERTEX_ATTRIBS
  - MAX_VERTEX_UNIFORM_VECTORS
  - MAX_VARYING_VECTORS
  - MAX_FRAGMENT_UNIFORM_VECTORS
  - MAX_TEXTURE_IMAGE_UNITS
  - And 90+ more parameters...

- [ ] Collect all supported formats (S)
  - Compressed texture formats
  - Supported color buffer formats
  - Depth/stencil formats

### Extensions Enumeration

- [ ] Enumerate all supported extensions (S)
  - Call getSupportedExtensions()
  - Store complete extension list
  - Sort alphabetically for consistency

- [ ] Test critical extension availability (S)
  - WEBGL_debug_renderer_info
  - OES_texture_float
  - WEBGL_lose_context
  - EXT_texture_filter_anisotropic

### 3D Rendering Test

- [ ] Implement 3D scene rendering (M)
  - Create vertex/fragment shaders
  - Render rotating cube or complex geometry
  - Apply textures and lighting

- [ ] Extract rendering output (S)
  - Capture frame as data URL
  - Extract pixel array (first 1000 pixels)
  - Calculate pixel checksum

- [ ] Measure rendering performance (XS)
  - Time shader compilation
  - Time rendering execution
  - Count triangles rendered

### Precision Testing

- [ ] Test floating-point precision (S)
  - Render precision test shader
  - Capture precision variations
  - Detect GPU-specific rounding

- [ ] Test shader capabilities (S)
  - Maximum shader complexity
  - Available precision qualifiers
  - Derivative support

### Data Structuring

- [ ] Build WebGL signal payload (M)
  - Organize all parameters into object
  - Include extensions array
  - Include rendering test results
  - Ensure JSON serializable

## Test Cases

### Happy Path

- **TC-001**: WebGL 2.0 context created successfully
  - Given: Modern browser with WebGL 2.0
  - When: WebGL collector runs
  - Then: WebGL 2.0 context created, version "WebGL 2.0"

- **TC-002**: GPU renderer extracted (masked and unmasked)
  - Given: Chrome with NVIDIA GPU
  - When: GPU info extracted
  - Then: renderer = "ANGLE (NVIDIA, ...)", unmasked contains full GPU model

- **TC-003**: All 100+ WebGL parameters collected
  - Given: WebGL context available
  - When: Parameters extracted
  - Then: Returns object with 100+ parameter key-value pairs

- **TC-004**: All extensions enumerated
  - Given: WebGL context
  - When: Extensions collected
  - Then: Returns array of 40-60 extension strings

- **TC-005**: 3D rendering test completes
  - Given: WebGL context
  - When: Rendering test executes
  - Then: Returns data URL, pixel array, and render time

### Error Cases

- **TC-010**: WebGL unavailable (disabled or unsupported)
  - Given: Browser with WebGL disabled
  - When: WebGL collector runs
  - Then: Returns null, no exceptions

- **TC-011**: WebGL context creation fails
  - Given: getContext('webgl2') returns null
  - When: Fallback to WebGL 1.0
  - Then: Creates WebGL 1.0 context successfully

- **TC-012**: Both WebGL 1.0 and 2.0 unavailable
  - Given: Ancient browser with no WebGL
  - When: WebGL collector runs
  - Then: Returns null, logs warning

- **TC-013**: Shader compilation fails
  - Given: Invalid shader code
  - When: 3D rendering attempted
  - Then: Catches error, returns partial data (parameters only)

- **TC-014**: Unmasked GPU extension unavailable
  - Given: Browser blocks WEBGL_debug_renderer_info
  - When: Unmasked info requested
  - Then: Returns only masked info, no errors

### Edge Cases

- **TC-020**: WebGL on headless browser
  - Given: Headless Chrome
  - When: WebGL collector runs
  - Then: Works, may return SwiftShader (software renderer)

- **TC-021**: WebGL with GPU blacklisted
  - Given: Outdated GPU on browser blacklist
  - When: WebGL attempted
  - Then: May return software renderer or null

- **TC-022**: WebGL in mobile browser
  - Given: Chrome Android
  - When: WebGL collector runs
  - Then: Succeeds, returns mobile GPU info (Adreno, Mali, etc.)

- **TC-023**: Multiple WebGL contexts
  - Given: Creating 10 WebGL contexts
  - When: All created simultaneously
  - Then: Handles context limits, doesn't crash

- **TC-024**: WebGL after GPU driver crash
  - Given: GPU context lost
  - When: WebGL collector runs
  - Then: Detects context loss, attempts recovery

### Performance Tests

- **TC-030**: WebGL collection completes in <150ms
  - Given: Modern device
  - When: Full WebGL collection runs
  - Then: Total time <150ms

- **TC-031**: WebGL rendering test is efficient
  - Given: 3D rendering test
  - When: Executed
  - Then: Completes in <50ms

- **TC-032**: WebGL memory usage minimal
  - Given: WebGL collector runs
  - When: Memory measured
  - Then: <10MB memory usage

- **TC-033**: WebGL context released after collection
  - Given: Collection complete
  - When: Context no longer needed
  - Then: Context destroyed, resources freed

### Security Tests

- **TC-040**: WebGL respects privacy settings
  - Given: Browser with WebGL privacy protection
  - When: GPU info requested
  - Then: Returns masked info only, respects browser policy

- **TC-041**: WebGL doesn't enable timing attacks
  - Given: Rendering time measured
  - When: Multiple runs executed
  - Then: Timing precision appropriate, not exploitable

### Cross-Platform Tests

- **TC-050**: WebGL on Chrome Windows (NVIDIA)
  - Given: Chrome on Windows with NVIDIA GPU
  - When: WebGL collector runs
  - Then: Returns "ANGLE (NVIDIA, ...)" renderer

- **TC-051**: WebGL on Chrome macOS (Intel)
  - Given: Chrome on Mac with Intel Iris
  - When: WebGL collector runs
  - Then: Returns "ANGLE (Intel, Intel Iris ...)" renderer

- **TC-052**: WebGL on Firefox Windows
  - Given: Firefox on Windows
  - When: WebGL collector runs
  - Then: Returns direct renderer (not ANGLE)

- **TC-053**: WebGL on Safari macOS
  - Given: Safari on Mac
  - When: WebGL collector runs
  - Then: Returns Apple GPU info

- **TC-054**: WebGL on mobile (ARM GPU)
  - Given: Android with Adreno/Mali
  - When: WebGL collector runs
  - Then: Returns mobile GPU details

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

### WebGL Context Creation
```javascript
function getWebGLContext() {
  const canvas = document.createElement('canvas');

  // Try WebGL 2.0 first
  let gl = canvas.getContext('webgl2');
  if (gl) return { gl, version: '2.0' };

  // Fallback to WebGL 1.0
  gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
  if (gl) return { gl, version: '1.0' };

  return null;
}
```

### Parameter Collection
```javascript
function collectWebGLParameters(gl) {
  const parameters = {
    MAX_TEXTURE_SIZE: gl.getParameter(gl.MAX_TEXTURE_SIZE),
    MAX_RENDERBUFFER_SIZE: gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
    MAX_VIEWPORT_DIMS: gl.getParameter(gl.MAX_VIEWPORT_DIMS),
    MAX_VERTEX_ATTRIBS: gl.getParameter(gl.MAX_VERTEX_ATTRIBS),
    MAX_VERTEX_UNIFORM_VECTORS: gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS),
    MAX_VARYING_VECTORS: gl.getParameter(gl.MAX_VARYING_VECTORS),
    MAX_FRAGMENT_UNIFORM_VECTORS: gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS),
    MAX_TEXTURE_IMAGE_UNITS: gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS),
    MAX_VERTEX_TEXTURE_IMAGE_UNITS: gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS),
    MAX_COMBINED_TEXTURE_IMAGE_UNITS: gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS),
    // ... 90+ more parameters
  };

  return parameters;
}
```

### 3D Rendering Test
```javascript
function renderWebGLTest(gl) {
  const startTime = performance.now();

  // Vertex shader
  const vertexShaderSource = `
    attribute vec3 position;
    void main() {
      gl_Position = vec4(position, 1.0);
    }
  `;

  // Fragment shader
  const fragmentShaderSource = `
    precision mediump float;
    void main() {
      gl_FragColor = vec4(1.0, 0.5, 0.2, 1.0);
    }
  `;

  // Compile shaders, create program, render geometry...

  const canvas = gl.canvas;
  const dataURL = canvas.toDataURL('image/png');
  const pixels = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4);
  gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, pixels);

  const renderTime = performance.now() - startTime;

  return {
    dataURL,
    pixelArray: Array.from(pixels).slice(0, 1000),
    renderTime,
    trianglesRendered: 2
  };
}
```

## Related Stories

- Blocked By: US-1 (SDK Core)
- Blocks: US-10 (Payload Serialization)
- Related: US-21 (Anti-Evasion), US-23 (Web Workers)
