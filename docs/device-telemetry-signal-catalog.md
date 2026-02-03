# Device Telemetry Signal Catalog

**Status:** Draft  
**Owner:** KBio Engineering Team  
**Last Updated:** 2026-02-01

This catalog lists every signal the Web SDK can collect, explains **what it is**, **why it’s useful**, and **how stable it is**. No browser‑exposed signal is truly “never changes.” Instead, signals are grouped by expected stability:

- **Stable**: usually unchanged across sessions; can change after OS/browser/hardware updates.
- **Semi‑stable**: can change with environment, permissions, or user settings.
- **Volatile**: can change frequently (per session or per page load).
- **Permissioned**: only available after user permission.

---

## 1) Device IDs & Sessions

| Signal | Description | Stability | Usefulness |
|---|---|---|---|
| `device_id` | Client device ID stored in localStorage + cookie | Stable (user can clear) | Primary long‑term identifier in the client |
| `session_id` | Stored in sessionStorage, reset on browser close | Volatile | Session grouping and behavioral analysis |
| `pulse_id` | Incrementing counter per event within a session | Volatile | Event ordering / sequencing |

---

## 2) Screen & Viewport

| Signal | Description | Stability | Usefulness |
|---|---|---|---|
| `screen.width/height` | Physical screen size in CSS pixels | Semi‑stable | Device class & monitor fingerprinting |
| `screen.avail_width/avail_height` | Usable screen space | Semi‑stable | Detect dock/taskbar layouts |
| `screen.color_depth` | Color depth (bits) | Stable | GPU/display characteristic |
| `screen.pixel_depth` | Pixel depth | Stable | GPU/display characteristic |
| `pixel_ratio` | `devicePixelRatio` | Semi‑stable | DPI / display class |
| `viewport.width/height` | Current viewport | Volatile | Contextual layout hints |

---

## 3) Navigator & Locale

| Signal | Description | Stability | Usefulness |
|---|---|---|---|
| `user_agent` | Legacy UA string | Semi‑stable | Browser/OS detection (low trust) |
| `user_agent_data.*` | UA‑CH high entropy values | Semi‑stable | Better OS/browser detection |
| `platform` | `navigator.platform` | Semi‑stable | OS family hint |
| `language` | Primary language | Semi‑stable | Locale fingerprinting |
| `languages[]` | Language list | Semi‑stable | Locale fingerprinting |
| `timezone` | IANA TZ | Semi‑stable | Geo/timezone fingerprinting |
| `timezone.offset_minutes` | Timezone offset minutes from UTC | Semi‑stable | Geo/timezone consistency |
| `locale` | Intl locale | Semi‑stable | Locale fingerprinting |
| `intl.*` | Calendar/numbering/hourCycle | Semi‑stable | Locale & region hints |
| `do_not_track` | DNT flag | Semi‑stable | Privacy setting hint |
| `cookie_enabled` | Cookie support | Stable | Capability detection |
| `webdriver` | Automation hint | Semi‑stable | Bot detection signal |
| `plugins_length` | Plugin count | Semi‑stable | Legacy fingerprint signal |
| `mime_types_length` | Mime type count | Semi‑stable | Legacy fingerprint signal |
| `pdf_viewer_enabled` | Built‑in PDF viewer | Semi‑stable | Browser capability hint |

---

## 4) CPU & Memory

| Signal | Description | Stability | Usefulness |
|---|---|---|---|
| `cpu.hardware_concurrency` | Logical cores | Semi‑stable | Device class fingerprint |
| `memory.device_memory_gb` | Approx RAM (GB) | Semi‑stable | Device class fingerprint |
| `memory.js_heap_*` | JS heap metrics (Chrome only) | Volatile | Runtime environment hint |

---

## 5) WebGL / GPU

| Signal | Description | Stability | Usefulness |
|---|---|---|---|
| `webgl.vendor/renderer` | GPU driver strings | Semi‑stable | Strong fingerprinting |
| `webgl.unmasked_*` | Debug renderer/vendor | Semi‑stable | Strong fingerprinting (when allowed) |
| `webgl.version` | WebGL version | Stable | Capability detection |
| `webgl.shading_language_version` | GLSL version | Stable | Capability detection |
| `webgl.limits.*` | Texture/renderbuffer limits | Semi‑stable | GPU capability fingerprint |

---

## 6) Pixel Fingerprint (Offscreen)

| Signal | Description | Stability | Usefulness |
|---|---|---|---|
| `raw.stats` | Luma statistics | Semi‑stable | Stable GPU/render pipeline signature |
| `raw.anomaly` | Uniform/high variance flags | Semi‑stable | Quick anomaly check |
| `raw.imperfections.hotspots` | Local deviation hotspots | Semi‑stable | Strong fingerprint component |
| `raw.pixels_sample` | Small sample of quantized pixels | Semi‑stable | Debug/verification |

Notes:
- Offscreen render; not tied to visible screen.
- Designed to be deterministic across sessions on the same device.

---

## 7) Audio Fingerprint (Offscreen)

| Signal | Description | Stability | Usefulness |
|---|---|---|---|
| `raw.audio.samples` | Small sample vector | Semi‑stable | Audio pipeline fingerprint |

---

## 8) Storage & Network

| Signal | Description | Stability | Usefulness |
|---|---|---|---|
| `storage.quota/usage` | Storage estimate | Volatile | Device class hint |
| `network.effective_type/downlink/rtt` | Network metrics | Volatile | Context / risk scoring |

---

## 9) Display Preferences

| Signal | Description | Stability | Usefulness |
|---|---|---|---|
| `prefers_dark/light` | Theme preference | Semi‑stable | Minor fingerprinting |
| `prefers_reduced_motion` | Motion preference | Semi‑stable | Minor fingerprinting |
| `prefers_contrast_*` | Contrast preference | Semi‑stable | Minor fingerprinting |
| `color_gamut` | Display gamut | Semi‑stable | Display fingerprint |
| `hdr_support` | HDR support | Semi‑stable | Display fingerprint |

---

## 10) Peripherals (Non‑privileged)

| Signal | Description | Stability | Usefulness |
|---|---|---|---|
| `bluetooth_api/usb_api/hid_api/serial_api` | API availability | Stable | Capability hints |
| `media_devices_count` | Count by kind | Semi‑stable | Peripheral fingerprint |
| `media_devices_labels_visible` | Labels visible? | Permissioned | Privacy/permission state |
| `gamepads_count` | Connected gamepads | Volatile | Peripheral context |

---

## 11) Permissioned Signals

| Signal | Description | Stability | Usefulness |
|---|---|---|---|
| `media_devices` (ids/labels) | Requires camera/mic permission | Permissioned | Strong but sensitive |
| `bluetooth/usb/hid/serial` | Requires user selection | Permissioned | Strong but sensitive |

---

## 12) Stability Summary

**Most stable (best for long‑term matching)**
- WebGL renderer/vendor + limits
- Pixel imperfection hotspots + stats
- Screen resolution / pixel ratio
- CPU cores / device memory

**Medium stability**
- Locale/timezone
- Display preferences
- Storage quota

**Volatile**
- Network metrics
- JS heap stats
- Session/pulse ids

---

## 13) Practical Matching Guidance

Use **multi‑signal scoring** rather than single features. A simple approach:

1. Score high‑entropy signals (WebGL + pixel imperfections) heavily.
2. Add medium‑entropy signals (screen, memory, locale).
3. Use volatile signals only as supporting context.

---

## 14) Important limitations

- Browsers do **not** expose real hardware serials.
- Some signals are reduced or frozen by privacy‑focused browsers.
- Always use fallbacks and missing signal reasons.

---

## 15) Related: location_alpha

Location signals are collected and stored separately in `location_alpha`. See:
- `docs/location-telemetry-signal-catalog.md`

## 16) Related: network_alpha

Network signals are collected and stored separately in `network_alpha`. See:
- `docs/network-telemetry-signal-catalog.md`
