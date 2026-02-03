# Device Telemetry: Hardware & Software Signals (Web SDK)

**Status:** Draft  
**Owner:** KBio Engineering Team  
**Last Updated:** 2026-02-01

This document lists browser-accessible signals that can be used for robust device fingerprinting, and clearly calls out what **cannot** be reliably accessed from a web page.

---

## 1) What you can and cannot access in a browser

### Not available (by design)
The browser does **not** expose stable hardware IDs or full peripheral inventories without explicit permissions. You cannot reliably access:
- motherboard / device serial numbers
- CPU serial ID
- GPU serial ID
- disk serial / volume IDs
- full USB/Bluetooth inventories
- hardware MAC addresses
- WiFi SSID or BSSID
- VPN/proxy configuration
- autofill data or saved passwords
- signed‑in browser account identity (Google/Apple/etc.)
- OS username or profile ID

### Partially available (best‑effort)
You can *infer* hardware and software characteristics:
- CPU core count, bitness, architecture (UA‑CH)
- Memory size (approx)
- GPU renderer/vendor (WebGL)
- Display color pipeline (gamut, HDR)
- OS/platform version (UA‑CH)
- Storage quota/usage

These are **not guaranteed** across browsers and may be frozen or reduced by privacy protections.

---

## 2) Signals captured by the SDK

### A) Software / OS layer
- `user_agent`
- `user_agent_data` (UA‑CH): platform, platformVersion, architecture, bitness, fullVersionList
- `platform`, `language`, `languages[]`
- `timezone`, `locale`
- `webdriver` (automation hint)
- `intl` (calendar, numberingSystem, hourCycle)
- `plugins_length`, `mime_types_length` (best‑effort)
- `pdf_viewer_enabled` (Chrome)
- `features`: WebAssembly, SharedArrayBuffer, crossOriginIsolated

### B) Hardware (best‑effort)
- `cpu.hardware_concurrency`
- `memory.device_memory_gb`
- `memory.js_heap_*` (Chrome)
- `display.screen` (resolution, orientation)
- `display.screen.pixel_depth`
- `battery` (if supported)
- `display_preferences` (color gamut, HDR, contrast, reduced motion)

### C) GPU / WebGL details
- `webgl.vendor`, `webgl.renderer`, `webgl.version`
- `webgl.unmasked_vendor` / `unmasked_renderer` (when extension available)
- `max_texture_size`, `max_renderbuffer_size`, `max_viewport_dims`, etc.

### D) Network + storage
- `network.effective_type`, `downlink`, `rtt`, `save_data`
- `storage.quota`, `storage.usage`

### E) Peripheral signals (non‑privileged)
- Availability of `usb`, `bluetooth`, `hid`, `serial` APIs
- `media_devices_count` by kind
- `gamepads_count` (if available)

If you enable `peripheralProbeMode="ids"`, the SDK will include media device IDs and labels **only when the browser provides them**, which typically requires explicit user permission.

### Permissioned signals
Some signals require explicit user permission and user gesture (click):
- camera/microphone (to reveal device labels/ids)
- bluetooth/usb/hid/serial device selection

The SDK exposes `requestPeripheralAccess()` to prompt when you choose to do so.

---

## 3) Deterministic screen/pixel signals (not tied to visible screen)

The SDK renders an **offscreen** deterministic scene and extracts:
- quantized pixel stats
- anomaly flags
- imperfection hotspots (sparse)

This does **not** depend on what’s on the user’s screen.

---

## 4) Matching strategy (summary)

Use a **multi‑signal** fingerprint score:
- pixel imperfections + stats
- WebGL renderer details
- OS/UA‑CH + device memory + CPU cores
- storage/network/locale/timezone

Avoid single‑signal decisions.

---

## 5) Configuration (SDK)

```ts
initialize({
  deviceTelemetry: {
    captureMode: "raw",
    rawPixelMode: "hotspots",
    peripheralProbeMode: "counts",
    includeUserAgentData: true,
    includeStorageEstimate: true,
    includeNetworkInfo: true,
    includePerformanceMemory: true,
    includeDisplayPrefs: true,
    includeWebglDetails: true
  }
});
```

---

## 6) Accuracy and limitations

- Browser privacy features can reduce entropy.
- Hardware/OS updates can change signals.
- Use rolling matches and partial‑match thresholds.
