# US-1: SDK Core Architecture & Initialization

**Feature**: Device Fingerprinting Data Collection
**Size**: L
**Phase**: MVP
**Dependencies**: None

## Description

Establish the foundational architecture for the device fingerprinting SDK, including module structure, initialization framework, feature detection system, and configuration management. This provides the infrastructure that all signal collectors will build upon.

## Acceptance Criteria

- [ ] SDK exports a global `kbio.fingerprint` namespace
- [ ] SDK initializes with API key and configuration options
- [ ] Feature detection system identifies available browser APIs before collection
- [ ] SDK supports initialization in multiple modes (fast, deep, continuous)
- [ ] Configuration validates and provides sensible defaults
- [ ] SDK bundle is <50KB gzipped (before signal collectors)
- [ ] Zero initialization errors on supported browsers

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Core Architecture

- [ ] Create module structure with ES6 modules (S)
  - Define `kbio.fingerprint` namespace
  - Set up module exports/imports
  - Configure build system (webpack/rollup)

- [ ] Implement SDK initialization function (M)
  - `kbio.fingerprint.init({ apiKey, mode, options })`
  - Validate API key format
  - Set default configuration values
  - Initialize collector registry

- [ ] Create configuration management system (S)
  - Default config object with all SDK settings
  - Config validation and type checking
  - Environment detection (dev/prod)

- [ ] Build feature detection framework (M)
  - Detect available browser APIs before using them
  - Create capability matrix (Canvas, WebGL, Audio, etc.)
  - Return fallback strategies for missing APIs

### Collector Registry

- [ ] Implement collector registry pattern (M)
  - Register signal collectors by tier
  - Maintain collector metadata (tier, priority, timeout)
  - Support dynamic collector loading

- [ ] Create collector orchestration system (M)
  - Execute collectors in priority order
  - Handle parallel vs. sequential execution
  - Implement collection timeouts

### Error Handling Infrastructure

- [ ] Build centralized error handling (S)
  - Custom error classes for SDK errors
  - Error logging to console (dev mode only)
  - Error aggregation for debugging

- [ ] Implement circuit breaker pattern (M)
  - Abort collector if timeout exceeded
  - Track failure rates per collector
  - Disable failing collectors automatically

### Configuration Options

- [ ] Define and document all config options (S)
  - `apiKey` (required)
  - `mode`: 'fast' | 'deep' | 'continuous'
  - `endpoint`: Backend API URL
  - `timeout`: Collection timeout in ms
  - `enableCache`: Local storage caching
  - `debug`: Enable debug logging

### Build & Bundle

- [ ] Set up build pipeline (M)
  - Webpack/Rollup configuration
  - ES6 → ES5 transpilation (Babel)
  - Minification and tree-shaking
  - Source maps for debugging

- [ ] Optimize bundle size (S)
  - Code splitting for collectors
  - Lazy loading for deep mode collectors
  - Remove unnecessary dependencies

### Testing Infrastructure

- [ ] Set up Jest testing framework (S)
  - Jest configuration
  - Test utilities and mocks
  - Browser API mocks (navigator, canvas, etc.)

- [ ] Create test fixtures and helpers (S)
  - Mock browser environments
  - Fake API responses
  - Helper functions for assertions

## Test Cases

### Happy Path

- **TC-001**: SDK initializes successfully with valid API key
  - Given: Valid API key "sk_test_123456"
  - When: `kbio.fingerprint.init({ apiKey: 'sk_test_123456' })`
  - Then: SDK ready, no errors, returns initialized status

- **TC-002**: SDK initializes with custom configuration
  - Given: Custom config `{ apiKey: 'sk_test_123', mode: 'fast', timeout: 1000 }`
  - When: SDK initialized
  - Then: Config applied correctly, mode set to 'fast', timeout 1000ms

- **TC-003**: SDK initializes with default configuration
  - Given: Only API key provided
  - When: SDK initialized
  - Then: Default mode 'fast', default timeout 5000ms, default endpoint set

- **TC-004**: Feature detection identifies available APIs
  - Given: Modern browser (Chrome 120+)
  - When: Feature detection runs
  - Then: Canvas: true, WebGL: true, Audio: true, all modern APIs detected

### Error Cases

- **TC-010**: SDK initialization fails with missing API key
  - Given: No API key provided
  - When: `kbio.fingerprint.init({})`
  - Then: Throws error "API key required"

- **TC-011**: SDK initialization fails with invalid API key format
  - Given: API key "invalid" (doesn't start with sk_)
  - When: SDK initialized
  - Then: Throws error "Invalid API key format"

- **TC-012**: SDK initialization fails with invalid mode
  - Given: Mode "invalid_mode"
  - When: SDK initialized
  - Then: Throws error "Mode must be 'fast', 'deep', or 'continuous'"

- **TC-013**: SDK initialization fails with invalid timeout
  - Given: Timeout -100
  - When: SDK initialized
  - Then: Throws error "Timeout must be positive number"

- **TC-014**: SDK handles double initialization
  - Given: SDK already initialized
  - When: `init()` called again
  - Then: Returns warning, doesn't re-initialize, uses existing instance

### Edge Cases

- **TC-020**: SDK initializes on browser with limited API support
  - Given: Browser with Canvas but no WebGL
  - When: Feature detection runs
  - Then: Canvas: true, WebGL: false, graceful degradation

- **TC-021**: SDK initializes in Incognito/Private mode
  - Given: Chrome Incognito mode (localStorage unavailable)
  - When: SDK initialized
  - Then: Detects private mode, disables caching, continues normally

- **TC-022**: SDK initializes with very long timeout
  - Given: Timeout 3600000ms (1 hour)
  - When: SDK initialized
  - Then: Accepts timeout, applies it correctly

- **TC-023**: SDK initializes with zero collectors registered
  - Given: No collectors loaded yet (code splitting)
  - When: SDK initialized
  - Then: Initializes successfully, ready to register collectors later

- **TC-024**: SDK initializes multiple instances with different API keys
  - Given: Two separate SDK instances
  - When: Both initialized with different API keys
  - Then: Each maintains separate state, no conflicts

### Performance Tests

- **TC-030**: SDK initialization completes quickly
  - Given: Standard browser environment
  - When: SDK initialized
  - Then: Initialization completes in <50ms

- **TC-031**: Feature detection runs efficiently
  - Given: All browser APIs available
  - When: Feature detection scans capabilities
  - Then: Completes in <10ms

- **TC-032**: SDK bundle size meets target
  - Given: Built SDK bundle
  - When: Bundle analyzed
  - Then: Gzipped size <50KB (core only, excluding collectors)

- **TC-033**: SDK memory footprint is minimal
  - Given: SDK initialized
  - When: Memory usage measured
  - Then: <2MB memory overhead

### Security Tests

- **TC-040**: SDK validates API key before sending requests
  - Given: Invalid API key format
  - When: Collection attempted
  - Then: Request blocked, error logged

- **TC-041**: SDK enforces HTTPS for production endpoints
  - Given: HTTP endpoint URL in production
  - When: SDK initialized
  - Then: Throws error "HTTPS required in production"

- **TC-042**: SDK doesn't expose sensitive config in global scope
  - Given: SDK initialized with API key
  - When: `window.kbio` inspected
  - Then: API key not accessible in clear text

- **TC-043**: SDK sanitizes error messages
  - Given: Error with sensitive data
  - When: Error logged to console
  - Then: Sensitive data redacted, safe error message shown

### Accessibility Tests

- **TC-050**: SDK initialization doesn't interfere with screen readers
  - Given: Screen reader active
  - When: SDK initialized
  - Then: No aria-live announcements, no DOM modifications

- **TC-051**: SDK respects prefers-reduced-motion
  - Given: User has prefers-reduced-motion: reduce
  - When: SDK initialized
  - Then: Feature detected, motion-based collectors adjusted

- **TC-052**: SDK doesn't block keyboard navigation
  - Given: User navigating with keyboard
  - When: SDK initialized and running
  - Then: No keyboard event blocking, tab order preserved

### Cross-Platform Tests

- **TC-060**: SDK initializes on Chrome 120+
  - Given: Chrome 120 on macOS
  - When: SDK initialized
  - Then: All features detected, no errors

- **TC-061**: SDK initializes on Firefox 120+
  - Given: Firefox 120 on Windows
  - When: SDK initialized
  - Then: All features detected (minor WebGL differences), no errors

- **TC-062**: SDK initializes on Safari 17+
  - Given: Safari 17 on macOS
  - When: SDK initialized
  - Then: Some features restricted by ITP, graceful degradation

- **TC-063**: SDK initializes on Edge 120+
  - Given: Edge 120 on Windows
  - When: SDK initialized
  - Then: Same as Chrome (Chromium-based), all features work

- **TC-064**: SDK initializes on Chrome Android
  - Given: Chrome on Android 12+
  - When: SDK initialized
  - Then: Mobile-specific features detected, reduced signal set

- **TC-065**: SDK initializes on Safari iOS
  - Given: Safari on iOS 16+
  - When: SDK initialized
  - Then: iOS restrictions detected, adjusted collectors

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

### Module Structure
```javascript
// core/sdk.js
export class FingerprintSDK {
  constructor(config) {
    this.config = this.validateConfig(config);
    this.collectors = new Map();
    this.features = this.detectFeatures();
  }

  async init() {
    // Initialization logic
  }

  validateConfig(config) {
    if (!config.apiKey) throw new Error('API key required');
    if (!config.apiKey.startsWith('sk_')) throw new Error('Invalid API key format');
    // More validation...

    return {
      ...this.defaultConfig,
      ...config
    };
  }

  detectFeatures() {
    return {
      canvas: typeof HTMLCanvasElement !== 'undefined',
      webgl: this.hasWebGL(),
      audio: typeof AudioContext !== 'undefined',
      // More feature detection...
    };
  }
}
```

### Configuration Schema
```javascript
const defaultConfig = {
  mode: 'fast',
  endpoint: 'https://api.kbio.io/v1/fingerprint/collect',
  timeout: 5000,
  enableCache: true,
  debug: false,
  retryAttempts: 3,
  retryDelay: 1000
};
```

### Collector Registry Pattern
```javascript
class CollectorRegistry {
  register(name, collector, metadata) {
    this.collectors.set(name, {
      collector,
      tier: metadata.tier,
      priority: metadata.priority,
      timeout: metadata.timeout
    });
  }

  async executeAll(mode) {
    const collectors = this.getCollectorsForMode(mode);
    const results = await Promise.allSettled(
      collectors.map(c => this.executeWithTimeout(c))
    );
    return results;
  }
}
```

## Related Stories

- Blocks: US-2, US-3, US-4, US-5, US-6, US-7, US-8, US-9, US-12, US-13, US-14, US-18, US-19
- Related: US-16 (Fast Mode), US-24 (Deep Mode), US-25 (Continuous Mode)
