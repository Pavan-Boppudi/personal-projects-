# Device Telemetry & Fingerprinting Signal Collection (Web SDK)

**Status:** Draft  
**Priority:** Critical  
**Owner:** kbio Engineering Team  
**Created:** 2026-01-30  
**Last Updated:** 2026-01-31  

This feature specifies the Web SDK’s **device signal collector**. The SDK collects a tiered, privacy-first set of device/environment signals and packages them into the canonical wire payload (`features/sdk-data-payload-schema.md`, `schemas/kbio-telemetry-payload.schema.json`) under `telemetry.device`.

Device matching, confidence scoring, and fraud/risk decisions are **backend responsibilities**.

---

## Overview

### Summary

Collect a stable-but-privacy-reviewed set of client-available signals (screen/navigator/feature matrix + compact fingerprints of certain subsystems) with:

- explicit consent/tier gating,
- strict time + byte budgets,
- capability-aware missing-signal reporting,
- hard prohibitions against sensitive payloads (raw pixels, raw audio buffers, DOM content).

### Goals

1. **Privacy-first minimization**: standard tier uses only compact summaries/hashes; extended tier is opt-in and still byte/time bounded.
2. **Auditability**: report what was collected vs. skipped and why (`missing_signals` + `capabilities`).
3. **Performance**: avoid long tasks; do expensive probes async/off-main-thread where possible; enforce timeouts.
4. **Cross-browser resilience**: best-effort collection with deterministic fallbacks.

### Non-Goals

- Client-side “confidence scores”, matching, or risk scoring.
- Persistence tricks that behave like tracking (third-party cookies, cross-site identifiers).
- Collecting raw content: typed characters, DOM text, URLs with query strings, audio/video streams.

---

## Collection Tiers

The collector MUST obey `privacy.collection_tier`:

- `minimal`: only coarse, low-risk environment basics (screen + navigator basics + capability matrix).
- `standard` (default): adds compact fingerprints (hashes/summaries) for selected subsystems.
- `extended`: opt-in, still bounded; adds a small number of additional probes that may be higher entropy or higher cost.

All tiers must also obey consent gating from `features/privacy-consent-compliance-controls.md`.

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

Prefer booleans + reasons over “probing everything”:

- storage: localStorage / IndexedDB / cookies / service worker availability
- graphics: canvas / WebGL / WebGL2 availability
- audio: WebAudio availability
- input: pointer/touch/keyboard events availability
- performance APIs: resource timing, long tasks observer availability

### D) Compact Subsystem Fingerprints (standard)

These are **summaries**; never send raw buffers.

1. **Canvas summary**:
   - render a tiny deterministic scene
   - compute `sha256` of the resulting pixels (hash only)
   - include probe timing + any exception reason

2. **WebGL summary**:
   - collect a small set of renderer parameters (where exposed)
   - render a tiny deterministic scene and hash output (hash only)
   - do not call extension-heavy enumeration in standard tier

3. **Audio summary**:
   - compute a small deterministic audio graph
   - hash a short derived feature vector (not raw audio samples)
   - strict timeout; skip if blocked

### E) Optional Signals (extended, opt-in)

Extended tier is for customers who explicitly choose higher-entropy probes and accept cost/compatibility tradeoffs.

Examples (bounded):
- curated font entropy sampling (small list, short timeout, no “500+ font” sweeps)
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
        "screen": { "width": 1440, "height": 900, "pixel_ratio": 2 },
        "navigator": { "hardware_concurrency": 8, "device_memory_gb": 8, "max_touch_points": 0 },
        "timezone": { "iana": "America/Los_Angeles" },
        "summaries": {
          "canvas_hash": "sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
          "webgl_hash": "sha256:abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789",
          "audio_hash": "sha256:1111111111111111111111111111111111111111111111111111111111111111"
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

Notes:
- `fingerprint_id` is an SDK-generated identifier for this device-signal snapshot (implementation detail). It must not require third-party calls.
- The backend performs matching, confidence, and fraud logic.

---

## Hard Prohibitions (Non-Negotiable)

The SDK must never transmit:

- raw canvas pixel buffers, images, or screenshots
- raw WebGL readbacks (`readPixels` arrays)
- raw audio sample arrays or microphone streams
- DOM content (`innerText`, `textContent`, HTML), input values, clipboard contents
- lists of installed fonts at scale (if any font probing exists, it must be small and bounded, and treated as extended-tier)

---

## Performance Budgets

Default budgets (configurable):

- Total device collector CPU time per page load: **<= 25ms** (p95) in supported browsers
- Any single probe timeout: **<= 15ms** (standard tier); **<= 25ms** (extended tier)
- Device telemetry bytes added to a payload: **<= 20KB** (standard), **<= 60KB** (extended)

If budgets would be exceeded:
- skip remaining probes and report `missing_signals` with `TIMEOUT` or `DISABLED_BY_TIER`.

---

## Edge Cases & Error Scenarios

1. **Privacy browsers / entropy reduction (Safari, Firefox strict, Tor-like)**
   - Many APIs may be frozen/blocked; collectors must treat this as expected.
   - Record missing_signals; do not retry aggressively.

2. **Storage blocked**
   - Device id may become in-memory; device signals still collected; backend correlates via fingerprint summaries.

3. **Long tasks / main-thread contention**
   - Defer heavy probes to idle time (requestIdleCallback where safe) and respect timeouts.

4. **Cross-origin isolation / CSP**
   - If CSP blocks required inline code paths, collector must degrade without breaking the page.

5. **Accessibility / assistive tech**
   - Device collection must not interfere with keyboard navigation, screen readers, or input handling.
   - Do not attach global listeners that modify events; this collector should be passive/observational only.

---

## Test Cases

### Unit

1. **No raw artifact leakage**
   - Given: a run with canvas/webgl/audio probes
   - When: payload is built
   - Then: no arrays resembling pixel buffers or audio sample arrays exist in `telemetry.device`

2. **Timeout enforcement**
   - Given: probe function intentionally sleeps beyond timeout
   - When: collector runs
   - Then: probe is skipped and `missing_signals` includes `{ reason: "TIMEOUT" }`

3. **Tier gating**
   - Given: collection_tier = minimal
   - When: collector runs
   - Then: summaries.* hashes omitted; only minimal signals present

### Integration

1. **Safari/blocked APIs**
   - Given: simulated blocked WebGL/Audio
   - When: init + collect
   - Then: payload includes missing_signals reasons and no exceptions escape

2. **Payload size bound**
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
