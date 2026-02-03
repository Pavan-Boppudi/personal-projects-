# Device Telemetry & Fingerprinting Signal Collection (Web SDK)

**Status:** Draft  
**Priority:** Critical  
**Owner:** KBio Engineering Team  
**Created:** 2026-01-30  
**Last Updated:** 2026-02-01  

This feature specifies the Web SDK's device signal collector. The SDK collects a tiered, privacy-first set of device/environment signals and packages them into the canonical wire payload under `telemetry.device`, then wraps it as `device_alpha_payload` for backend storage.

Device matching, confidence scoring, and fraud/risk decisions are backend responsibilities.

---

## Overview

### Summary

Collect a stable-but-privacy-reviewed set of client-available signals (screen/navigator/feature matrix + compact fingerprints or raw probes for certain subsystems) with:

- explicit consent/tier gating,
- strict time + byte budgets,
- capability-aware missing-signal reporting,
- hard prohibitions against sensitive payloads (actual screen captures, raw audio buffers, DOM content).

### Goals

1. Privacy-first minimization: standard tier defaults to raw during verification, but can switch to compact hashes; extended tier is opt-in and still byte/time bounded.
2. Auditability: report what was collected vs. skipped and why (`missing_signals` + `capabilities`).
3. Performance: avoid long tasks; do expensive probes async/off-main-thread where possible; enforce timeouts.
4. Cross-browser resilience: best-effort collection with deterministic fallbacks.

### Non-Goals

- Client-side confidence scores, matching, or risk scoring.
- Persistence tricks that behave like tracking (third-party cookies, cross-site identifiers).
- Collecting raw content: typed characters, DOM text, URLs with query strings, audio/video streams.

---

## Collection Tiers

The collector must obey `privacy.collection_tier`:

- `minimal`: only coarse, low-risk environment basics (screen + navigator basics + capability matrix).
- `standard` (default): adds compact fingerprints (hashes/summaries) for selected subsystems.
- `extended`: opt-in, still bounded; adds a small number of additional probes that may be higher entropy or higher cost.

All tiers must also obey consent gating from `features/privacy-consent-compliance-controls.md`.

---

## Capture Modes

Device telemetry supports two capture modes:

- `raw` (default for now): includes raw probe outputs for verification (pixel arrays, sample vectors). This is bounded by time + byte budgets.
- `hash`: replaces raw artifacts with SHA-256 hashes for privacy-preserving collection.

The mode is set via `deviceTelemetry.captureMode`.

---

## Signal Catalog (Recommended)

Signals are grouped into stable categories. Values should be normalized (types/units) and avoid high-risk raw artifacts.

### A) Screen & Viewport (minimal)

- `screen.width`, `screen.height`
- `screen.avail_width`, `screen.avail_height`
- `screen.color_depth`
- `screen.pixel_ratio` (`devicePixelRatio`)
- `viewport.width`, `viewport.height` (optional; can change during resize)

### B) Navigator & Platform (minimal)

- `navigator.user_agent` (optionally also in `context.user_agent`)
- `navigator.language`, `navigator.languages_count`
- `navigator.platform` (where available; some browsers freeze/omit)
- `navigator.hardware_concurrency`
- `navigator.device_memory_gb` (where available)
- `navigator.max_touch_points`
- `timezone.iana` (`Intl.DateTimeFormat().resolvedOptions().timeZone`)

### C) Capability / Feature Matrix (minimal)

Prefer booleans + reasons over probing everything:

- storage: localStorage / IndexedDB / cookies / service worker availability
- graphics: canvas / WebGL / WebGL2 availability
- audio: WebAudio availability
- input: pointer/touch/keyboard events availability
- performance APIs: resource timing, long tasks observer availability

### D) Subsystem Probes (standard)

These are summaries or raw artifacts depending on `captureMode`.

1. Canvas summary:
   - render a tiny deterministic scene
   - compute `sha256` of the resulting pixels (hash mode)
   - include downsampled + quantized pixel array (raw mode, optional)
   - default to hotspots-only (no full pixel grid)
   - include pixel stats + anomaly flags + imperfection hotspots for quick validation
   - include probe timing + any exception reason

2. WebGL summary:
   - collect a small set of renderer parameters (where exposed)
   - render a tiny deterministic scene and hash output (hash mode)
   - include downsampled + quantized pixel array (raw mode, optional)
   - default to hotspots-only (no full pixel grid)
   - include pixel stats + anomaly flags + imperfection hotspots for quick validation
   - do not call extension-heavy enumeration in standard tier

3. Audio summary:
   - compute a small deterministic audio graph
   - hash a short derived feature vector (hash mode)
   - include raw sample vector (raw mode, capped)
   - strict timeout; skip if blocked

### E) Optional Signals (extended, opt-in)

Extended tier is for customers who explicitly choose higher-entropy probes and accept cost/compatibility tradeoffs.

Examples (bounded):
- curated font entropy sampling (small list, short timeout, no 500+ font sweeps)
- mediaDevices counts only (no labels, no deviceIds; never prompt)
- hardware concurrency timing micro-benchmark (small and capped)

---

## Wire Payload (telemetry.device)

```json
{
  "telemetry": {
    "device": {
      "fingerprint_id": "fp_dev_...",
      "signals": {
        "capture_mode": "raw",
        "screen": { "width": 1440, "height": 900, "pixel_ratio": 2 },
        "navigator": { "hardware_concurrency": 8, "device_memory_gb": 8, "max_touch_points": 0 },
        "timezone": { "iana": "America/Los_Angeles" },
        "raw": {
          "canvas": {
            "width": 16,
            "height": 16,
            "format": "rgba4",
            "pixels_sample": [15, 6, 0, 15],
            "stats": { "mean_luma": 0.42, "stdev_luma": 0.08 },
            "anomaly": { "is_uniform": false, "is_high_variance": false },
            "imperfections": {
              "mean_delta": 0.18,
              "max_delta": 1.9,
              "outlier_ratio": 0.05,
              "hotspots": [{ "x": 3, "y": 7, "delta": 1.9, "rgba4": [15, 8, 3, 15] }]
            }
          },
          "webgl": {
            "width": 16,
            "height": 16,
            "format": "rgba4",
            "pixels_sample": [1, 5, 12, 15],
            "stats": { "mean_luma": 0.31, "stdev_luma": 0.12 },
            "anomaly": { "is_uniform": false, "is_high_variance": false },
            "imperfections": {
              "mean_delta": 0.21,
              "max_delta": 2.4,
              "outlier_ratio": 0.07,
              "hotspots": [{ "x": 9, "y": 2, "delta": 2.4, "rgba4": [2, 6, 8, 9] }]
            }
          },
          "audio": { "sample_rate": 44100, "samples": [0.0001, -0.0002] }
        },
        "probe_timings_ms": { "canvas": 3, "webgl": 7, "audio": 12 }
      },
      "missing_signals": [
        { "name": "webgl2", "reason": "UNAVAILABLE_OR_BLOCKED" }
      ]
    }
  }
}
```

### device_alpha wrapper (backend storage)

The SDK wraps the payload in a `device_alpha_payload` object when sending to the backend:

```json
{
  "device_client_id": "dev_...",
  "fingerprint_id": "fp_dev_...",
  "device_alpha_payload": {
    "telemetry": { "device": { "..." : "..." } }
  },
  "org_id": 1,
  "workspace_id": 1
}
```

---

## Location telemetry (location_alpha)

Location telemetry is collected separately and stored as `location_alpha_payload`.

### Config

- `locationTelemetry.enabled` (default `true`)
- `locationTelemetry.permissionMode` (`manual` or `on_init`, default `on_init`)
- `locationTelemetry.endpointPath` (default `/location-alpha`)
- `locationTelemetry.timeoutMs` (default `8000`)

### Permission flow

- `manual`: SDK captures location **only if already granted**. Use `kbio.requestLocationAccess()` to prompt.
- `on_init`: SDK prompts on initialization.

If permission is denied or not granted, `location_extracted.status` will be `no_permission` or `permission_required`.

### Wire payload (location_alpha)

```json
{
  "device_client_id": "dev_...",
  "location_client_id": "loc_...",
  "location_alpha_payload": {
    "telemetry": {
      "location": {
        "location_id": "loc_...",
        "captured_at": "2026-02-01T12:00:00Z",
        "location_extracted": {
          "status": "ok",
          "permission_state": "granted",
          "coords": {
            "latitude": 37.7749,
            "longitude": -122.4194,
            "accuracy": 32
          },
          "timestamp": 1738420800000
        },
        "location_ip": {
          "address": "203.0.113.10",
          "source": "server",
          "lookup_status": "ok",
          "geo": { "city": "San Francisco", "region": "CA" }
        }
      }
    }
  },
  "org_id": 1,
  "workspace_id": 1
}
```

IP geo enrichment is performed by the backend if `KBIO_IP_GEO_URL` is configured.

---

## Network telemetry (network_alpha)

Network telemetry is collected separately and stored as `network_alpha_payload`. See:
- `docs/network-telemetry-web-sdk.md`
- `docs/network-telemetry-signal-catalog.md`

## Keyboard & mouse biometrics

- `docs/keyboard-telemetry-web-sdk.md`
- `docs/mouse-telemetry-web-sdk.md`

## Transmission modes

- `docs/continuous-auth-event-modes.md`

Notes:
- `fingerprint_id` is an SDK-generated identifier for this device-signal snapshot (implementation detail). It must not require third-party calls.
- The backend performs matching, confidence, and fraud logic.

---

## Hard Prohibitions (Non-Negotiable)

The SDK must never transmit:

- raw microphone streams
- DOM content (`innerText`, `textContent`, HTML), input values, clipboard contents
- lists of installed fonts at scale (if any font probing exists, it must be small and bounded, and treated as extended-tier)

Raw canvas/WebGL/audio arrays are permitted only when `deviceTelemetry.captureMode = "raw"` and only within strict byte/time budgets for verification purposes. Raw pixel arrays must be downsampled and quantized (e.g., 16x16 rgba4) to keep payloads sane.

---

## Performance Budgets

Default budgets (configurable):

- Total device collector CPU time per page load: <= 25ms (p95) in supported browsers
- Any single probe timeout: <= 15ms (standard tier); <= 25ms (extended tier)
- Device telemetry bytes added to a payload: <= 120KB (standard raw), <= 200KB (extended raw)

If budgets would be exceeded:
- skip remaining probes and report `missing_signals` with `TIMEOUT` or `DISABLED_BY_TIER`.

---

## Edge Cases & Error Scenarios

1. Privacy browsers / entropy reduction (Safari, Firefox strict, Tor-like)
   - Many APIs may be frozen/blocked; collectors must treat this as expected.
   - Record missing_signals; do not retry aggressively.

2. Storage blocked
   - Device id may become in-memory; device signals still collected; backend correlates via fingerprint summaries.

3. Long tasks / main-thread contention
   - Defer heavy probes to idle time (requestIdleCallback where safe) and respect timeouts.

4. Cross-origin isolation / CSP
   - If CSP blocks required inline code paths, collector must degrade without breaking the page.

5. Accessibility / assistive tech
   - Device collection must not interfere with keyboard navigation, screen readers, or input handling.
   - Do not attach global listeners that modify events; this collector should be passive/observational only.

---

## Test Cases

### Unit

1. No raw artifact leakage
   - Given: a run with canvas/webgl/audio probes
   - When: payload is built
   - Then: no arrays resembling pixel buffers or audio sample arrays exist in `telemetry.device`

2. Timeout enforcement
   - Given: probe function intentionally sleeps beyond timeout
   - When: collector runs
   - Then: probe is skipped and `missing_signals` includes `{ reason: "TIMEOUT" }`

3. Tier gating
   - Given: collection_tier = minimal
   - When: collector runs
   - Then: summaries.* hashes omitted; only minimal signals present

### Integration

1. Safari/blocked APIs
   - Given: simulated blocked WebGL/Audio
   - When: init + collect
   - Then: payload includes missing_signals reasons and no exceptions escape

2. Payload size bound
   - Given: extended tier enabled
   - When: collector runs
   - Then: payload stays under configured byte caps (drop/omit excess fields if needed)

---

## Security, Privacy, & Compliance

- Default tier is safe by design (hashes/summaries, not raw artifacts).
- Consent gating must occur at capture-time, not after buffering.
- No third-party calls; only communicate with configured `endpoint`.

---

## Monitoring & Observability

Recommended diagnostics:
- `device.probes_attempted`, `device.probes_succeeded`, `device.probes_timed_out`
- `device.byte_size_estimate`
- `device.missing_signals_counts` by reason

Expose via `kbio.getDiagnostics()` and/or include in `diagnostics` payload block.
