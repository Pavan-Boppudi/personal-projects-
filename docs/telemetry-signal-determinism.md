# Telemetry Signal Determinism and Reference (Web SDK)

**Status:** Draft  
**Owner:** KBio Engineering Team  
**Last Updated:** 2026-02-01

This document lists all signals collected by the Web SDK across device, network, location, keyboard, and mouse modules. Each signal includes a determinism/stability rating and a short note on usefulness.

## Determinism bands

- **Stable**: rarely changes across sessions on the same device, but can change after OS/browser/hardware updates.
- **Semi-stable**: changes with environment, settings, or permissions.
- **Volatile**: can change per session or per page load.
- **Permissioned**: only available after user permission.
- **Session**: specific to the current session or page.

---

## 1) Identity and session

| Signal | Description | Stability | Usefulness |
|---|---|---|---|
| `identity.device_id` | SDK-generated device id stored in localStorage/cookie | Semi-stable | Long-lived client identifier |
| `identity.session_id` | Session id stored in sessionStorage | Session | Session grouping |
| `identity.session_pulse` | Monotonic counter per payload | Session | Ordering and integrity |

---

## 2) Device telemetry (telemetry.device)

### Screen and viewport
| Signal | Description | Stability | Usefulness |
|---|---|---|---|
| `screen.width/height` | Physical screen size in CSS pixels | Semi-stable | Display and monitor fingerprinting |
| `screen.avail_width/avail_height` | Usable screen size | Semi-stable | OS layout hint |
| `screen.color_depth` | Color depth | Stable | Display/gpu hint |
| `screen.pixel_depth` | Pixel depth | Stable | Display/gpu hint |
| `screen.pixel_ratio` | devicePixelRatio | Semi-stable | DPI class |
| `viewport.width/height` | Current viewport | Volatile | Context only |

### Navigator and locale
| Signal | Description | Stability | Usefulness |
|---|---|---|---|
| `navigator.user_agent` | UA string | Semi-stable | OS/browser hint |
| `navigator.platform` | Platform string | Semi-stable | OS family hint |
| `navigator.language` | Primary language | Semi-stable | Locale hint |
| `navigator.languages` | Language list | Semi-stable | Locale hint |
| `navigator.hardware_concurrency` | Logical cores | Semi-stable | Device class |
| `navigator.device_memory_gb` | Approx RAM | Semi-stable | Device class |
| `navigator.max_touch_points` | Touch points | Semi-stable | Device class |
| `timezone.iana` | IANA timezone | Semi-stable | Geo/locale hint |

### Software signals
| Signal | Description | Stability | Usefulness |
|---|---|---|---|
| `software.user_agent_data.*` | UA-CH high entropy values | Semi-stable | OS/browser detail |
| `software.webdriver` | Automation flag | Semi-stable | Bot hint |
| `software.intl.*` | Intl options | Semi-stable | Locale hint |
| `software.plugins_length` | Plugin count | Semi-stable | Legacy fingerprinting |
| `software.mime_types_length` | Mime types count | Semi-stable | Legacy fingerprinting |

### Hardware signals
| Signal | Description | Stability | Usefulness |
|---|---|---|---|
| `hardware.cpu.hardware_concurrency` | Logical cores | Semi-stable | Device class |
| `hardware.memory.device_memory_gb` | Approx RAM | Semi-stable | Device class |
| `hardware.memory.js_heap_*` | JS heap stats | Volatile | Runtime hint |
| `hardware.display.screen.*` | Screen metrics | Semi-stable | Display fingerprinting |
| `hardware.display_preferences.*` | Prefers/contrast/color gamut | Semi-stable | Display pipeline hints |
| `hardware.storage.*` | Storage estimate | Volatile | Environment hint |
| `hardware.battery.*` | Battery status | Volatile | Device context |
| `hardware.peripherals.*` | Peripheral API availability and counts | Semi-stable | Capability hints |

### Pixel and audio probes
| Signal | Description | Stability | Usefulness |
|---|---|---|---|
| `raw.canvas.stats` | Luma stats | Semi-stable | Render pipeline fingerprint |
| `raw.canvas.imperfections` | Hotspot deltas | Semi-stable | Strong fingerprint signal |
| `raw.canvas.pixels_sample` | Small quantized sample | Semi-stable | Debug/validation |
| `raw.webgl.stats` | Luma stats | Semi-stable | GPU pipeline hint |
| `raw.webgl.imperfections` | Hotspot deltas | Semi-stable | Strong fingerprint signal |
| `raw.audio.samples` | Small sample vector | Semi-stable | Audio pipeline fingerprint |

---

## 3) Network telemetry (telemetry.network)

| Signal | Description | Stability | Usefulness |
|---|---|---|---|
| `connection.type` | wifi/cellular/ethernet/unknown | Semi-stable | Environment hint |
| `connection.effective_type` | slow-2g/2g/3g/4g | Semi-stable | Latency class |
| `connection.rtt_ms` | RTT estimate | Volatile | Latency context |
| `connection.downlink_mbps` | Downlink estimate | Volatile | Throughput context |
| `connection.downlink_max_mbps` | Max downlink | Semi-stable | Upper bound hint |
| `connection.is_cellular` | Derived from type | Semi-stable | Mobile hint |
| `connection.is_mobile` | UA/UA-CH hint | Semi-stable | Mobile hint |
| `online` | navigator.onLine | Volatile | Connectivity state |
| `endpoint_rtt_ms` | First-party request RTT | Volatile | Delivery health |
| `resource_timing_summary.*` | Aggregated timing stats | Volatile | Performance context |
| `webrtc.available` | RTCPeerConnection present | Semi-stable | Capability hint |
| `wifi.ssid` | Not exposed in browser | N/A | Not available |
| `vpn.status` | Not exposed in browser | N/A | Not available |
| `proxy.status` | Not exposed in browser | N/A | Not available |

---

## 4) Location telemetry (telemetry.location)

| Signal | Description | Stability | Usefulness |
|---|---|---|---|
| `location_extracted.status` | ok/no_permission/unavailable/timeout | Volatile | Diagnostics |
| `location_extracted.permission_state` | granted/prompt/denied | Semi-stable | Consent state |
| `location_extracted.coords.*` | Latitude/longitude/accuracy | Permissioned | Strong geo anchor |
| `location_ip.address` | Client IP observed by backend | Semi-stable | Network anchor |
| `location_ip.geo.*` | Provider-specific geo fields | Volatile | Region/ISP hints |

---

## 5) Keyboard telemetry (telemetry.keyboard)

| Signal | Description | Stability | Usefulness |
|---|---|---|---|
| `events[]` | 9-field tuples (zone, class, timing, pressure) | Volatile | Behavioral biometrics |
| `timing[]` | performance.now + event.timeStamp + Date.now | Volatile | Clock drift checks |
| `field_context[]` | Coarse field context | Volatile | Interaction context |
| `sensors.*` | Mobile sensors if enabled | Volatile | Context under motion |

---

## 6) Mouse telemetry (telemetry.mouse)

| Signal | Description | Stability | Usefulness |
|---|---|---|---|
| `gestures[]` | 14-field gesture tuples | Volatile | Behavioral biometrics |
| `batch_aggregates.*` | Optional summary stats | Volatile | Aggregated trends |

---

## 7) Important limitations

- Browsers do not expose hardware serial numbers, OS usernames, WiFi SSID/BSSID, or signed-in account identities.
- Autofill and saved password data are not accessible to web pages.
- Peripheral device IDs are permissioned and often ephemeral.
- Privacy-focused browsers may reduce or freeze many signals.
