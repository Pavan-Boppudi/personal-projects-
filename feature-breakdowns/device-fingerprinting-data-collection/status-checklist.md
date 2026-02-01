# Device Fingerprinting Data Collection - Status Checklist

Updated: 2026-01-31

Legend: [x] done, [ ] pending/partial

## US-1: SDK Core Architecture & Initialization
### Done
- [x] Global namespace exported: `window.kbio.fingerprint`
- [x] Init config validation + defaults; API key format validation
- [x] Feature detection via capabilities matrix
- [x] Modes wired: `fingerprint.mode` supports fast/deep/continuous
- [x] Consent gating enforced in collectors
### Pending
- [ ] Explicit collector registry + priority orchestration (current orchestration is in DeviceCollector only)
- [ ] Full circuit‑breaker policy spec + documented reason codes
- [ ] Bundle size target verified (<50KB core)
- [ ] Build pipeline notes / docs updates

## US-2: Canvas Fingerprinting
### Done
- [x] Canvas data URL + raw pixel array (bounded)
- [x] Text metrics + glyph signatures
- [x] Rendering performance timings
- [x] Poisoning/randomization detection (multi‑render compare)
### Pending
- [ ] Expanded font effects/variations per spec
- [ ] Perf budget validation (<100ms) across devices

## US-3: WebGL Fingerprinting
### Done
- [x] WebGL1/2 context detection + fallback
- [x] GPU masked/unmasked vendor/renderer + versions
- [x] Extensions enumerated
- [x] Render test + pixel capture + checksum
- [x] Precision capability sampling (basic)
### Pending
- [ ] Full 100+ WebGL parameter coverage (currently partial)
- [ ] 3D scene complexity tests + richer metrics
- [ ] Perf budget validation (<150ms)

## US-4: Audio Fingerprinting
### Done
- [x] Audio samples + FFT (offline preferred)
- [x] Context properties (sample rate, channels, latency fields)
- [x] Silent collection (no playback)
### Pending
- [ ] Latency measurement methodology validation
- [ ] Perf budget validation (<80ms)

## US-5: Screen & Hardware Properties
### Done
- [x] Screen dimensions, DPR, orientation
- [x] Hardware concurrency, device memory, touch points
- [x] Media device counts (privacy‑preserving)
- [x] Subpixel rendering sample
### Pending
- [ ] Media device detail beyond counts (if required by spec)

## US-6: Font Detection
### Done
- [x] 300–600 font tests (tier‑based)
- [x] Font metrics + per‑character width signatures
- [x] Worker offload when available
### Pending
- [ ] Perf budget validation (<200ms)

## US-7: Browser Features & Plugins
### Done
- [x] Feature detection across window/navigator/document/screen
- [x] Plugin enumeration
- [x] Extension artifact heuristics
### Pending
- [ ] 200+ explicit API coverage verification (currently partial list)
- [ ] Perf budget validation (<100ms)

## US-8: Monotonic Signals
### Done
- [x] OS + browser version parsing
- [x] WebGL version + shading language version
- [x] API version indicators (IndexedDB/SW/WebRTC/WebAssembly/WebGPU)

## US-9: Semi‑Stable & Volatile Signals
### Done
- [x] Timezone + languages
- [x] Cookie + DNT/GPC signals
- [x] Battery/network/performance/memory signals

## US-10: Raw Signal Payload Serialization
### Done
- [x] Tiered signal structure inside device payload
- [x] Collection metadata + timings + error/warn list
- [x] JSON‑safe serialization guard
### Pending
- [ ] Payload compression (optional)
- [ ] Hard limit enforcement (<500KB) beyond warning
- [ ] Schema validation step

## US-11: Backend API Integration
### Done
- [x] Fingerprint client POST `/api/v1/fingerprint/collect`
- [x] Authorization header + retry/backoff + timeout
- [x] HTTPS enforcement in production
- [x] Response normalization (device_id/match_confidence/risk_flags)

## US-12: Error Handling & Graceful Degradation
### Done
- [x] Per‑collector try/catch + timeout + missing reason codes
- [x] Collector auto‑disable after repeated failures
- [x] Consent gating enforced
### Pending
- [ ] Minimum viable 20‑signal guarantee (explicit enforcement)
- [ ] Formalized circuit‑breaker policy documentation

## US-13: Performance & System Monitoring
### Done
- [x] CPU drift samples (interval jitter)
- [x] Memory samples (when available)
- [x] Frame timing + FPS estimate
- [x] GC event observer (best‑effort)

## US-14: User Interaction Signals
### Done
- [x] Mouse movement velocity/acceleration samples
- [x] Scroll delta samples
- [x] Keyboard timing summary (no content)

## US-15: Local Storage & Caching
### Done
- [x] IndexedDB cache with TTL
- [x] Safe fallback on unavailability

## US-16: Fast Collection Mode
### Done
- [x] Mode flag wired
- [x] Shorter time budgets for heavy collectors
### Pending
- [ ] Explicit priority system + collector ordering policy
- [ ] Perf budget validation (<800ms)

## US-17: Cross‑Browser Compatibility Testing
### Pending
- [ ] Chrome/Firefox/Safari/Edge/mobile validation + quirks doc

## US-18: Clock Drift Measurement
### Done
- [x] 10s sampling + ppm/jitter calculation

## US-19: Pixel Imperfection Detection
### Done
- [x] Canvas‑based scan grid + anomaly capture (simulated)
### Pending
- [ ] True full‑screen scan + multi‑monitor handling

## US-20: Audio Noise Floor Capture
### Done
- [x] Microphone RMS snapshots (opt‑in)
### Pending
- [ ] Permission UX strategy / documentation

## US-21: Anti‑Evasion Detection
### Done
- [x] Basic webdriver/headless/UA consistency flags
- [x] Canvas/WebGL poisoning flags
### Pending
- [ ] Broader automation signature coverage
- [ ] False‑positive tuning/validation

## US-22: Signal Drift Detection
### Done
- [x] Baseline vs current diff + heuristic classification
### Pending
- [ ] Expanded drift rules + accuracy tuning

## US-23: Web Workers for Async Collection
### Done
- [x] OffscreenCanvas worker for canvas + fonts
- [x] Fallback to main thread
### Pending
- [ ] Worker support for WebGL/audio (if required)

## US-24: Deep Collection Mode
### Done
- [x] Deep mode triggers hardware‑noise tasks
- [x] Background async collection

## US-25: Continuous Collection Mode
### Done
- [x] Periodic environmental sampling + drift updates
- [x] Revision bump for incremental sends
### Pending
- [ ] Explicit start/stop controls exposed in API
- [ ] Perf validation for long sessions
