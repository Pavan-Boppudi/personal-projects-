# Network Telemetry Signal Catalog

**Status:** Draft  
**Owner:** KBio Engineering Team  
**Last Updated:** 2026-02-01

This catalog lists every signal the Web SDK can collect for **network_alpha**, explains what it is, how stable it is, and why it matters.

Signal stability bands:

- **Stable**: rarely changes.
- **Semi‑stable**: changes with network or environment.
- **Volatile**: can change per session or per page load.

---

## 1) Connection hints (Network Information API)

| Signal | Description | Stability | Usefulness |
|---|---|---|---|
| `connection.type` | Reported network type (wifi/cellular/ethernet/unknown) | Semi‑stable | Coarse environment hint |
| `connection.effective_type` | Effective type (`slow-2g`, `2g`, `3g`, `4g`) | Semi‑stable | Latency/bandwidth class |
| `connection.rtt_ms` | Estimated RTT (ms) | Volatile | Latency context |
| `connection.downlink_mbps` | Estimated downlink | Volatile | Throughput context |
| `connection.downlink_max_mbps` | Reported max downlink (if exposed) | Semi‑stable | Upper bound hint |
| `connection.is_cellular` | Derived from `connection.type` | Semi‑stable | Mobile hint |
| `connection.is_mobile` | UA/UA-CH hint | Semi‑stable | Mobile hint |
| `connection.save_data` | Save‑Data preference | Semi‑stable | Data‑saver context |
| `online` | `navigator.onLine` | Volatile | Offline vs online state |
| `wifi.ssid` | Not available in browser | N/A | Not exposed |
| `vpn.status` | Not available in browser | N/A | Not exposed |
| `proxy.status` | Not available in browser | N/A | Not exposed |

If the API is unavailable, the SDK adds `missing_signals: [{ name: "connection_api", reason: "UNAVAILABLE_OR_BLOCKED" }]`.

---

## 2) Endpoint RTT (first‑party only)

| Signal | Description | Stability | Usefulness |
|---|---|---|---|
| `endpoint_rtt_ms` | Round‑trip time for SDK API call | Volatile | Delivery health + latency context |

Notes:
- Derived from the SDK’s own request duration.
- No third‑party pings.

---

## 3) Resource timing summary (aggregate only)

| Signal | Description | Stability | Usefulness |
|---|---|---|---|
| `resource_timing_summary.count` | Number of sampled resources | Volatile | Sample confidence |
| `dns_ms_p50` | Median DNS time | Volatile | Connection quality |
| `connect_ms_p50` | Median connect time | Volatile | Connection quality |
| `ttfb_ms_p50` | Median time‑to‑first‑byte | Volatile | Server + network latency |
| `response_ms_p50` | Median response time | Volatile | Throughput |

Rules:
- Aggregate only, no URLs or names.
- Same‑origin only by default.
- Optional p90s via `resourceTiming.includeP90`.

---

## 4) WebRTC availability (boolean only)

| Signal | Description | Stability | Usefulness |
|---|---|---|---|
| `webrtc.available` | RTCPeerConnection present | Semi‑stable | Capability hint |

No ICE candidates or local IPs are collected.

---

## 5) Limitations (important)

- WiFi SSID, VPN status, and proxy configuration are not exposed to web pages.
- The SDK reports these fields as `unavailable_in_browser` for completeness.
