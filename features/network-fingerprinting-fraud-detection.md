# Network Telemetry Data Collection (Web SDK)

**Status:** Draft  
**Priority:** High  
**Owner:** kbio Engineering Team  
**Created:** 2026-01-30  
**Last Updated:** 2026-01-31  

This feature specifies the Web SDK’s **network telemetry collector**. It is intentionally scoped to **client-available**, privacy-safe signals. IP reputation, geolocation, ASN/ISP lookup, VPN/proxy/Tor detection, clustering, and risk scoring are **backend responsibilities**.

Canonical wire payload: `features/sdk-data-payload-schema.md` (`schemas/kbio-telemetry-payload.schema.json`).

---

## Overview

### Summary

Collect lightweight network characteristics and timing hints that:

- help interpret behavioral biometrics (latency affects typing/mouse cadence),
- support delivery health (endpoint RTT, retry pressure),
- provide coarse “environment” signals (e.g., Save-Data, effective connection type),
- enable backend enrichment (server sees IP/ASN/etc; client provides context + quality).

### Goals

1. **Privacy-first**: no browser calls to third-party IP/geo/reputation providers; no client-side “public IP discovery”.
2. **Low overhead**: <5ms work per collection tick; avoid per-resource URL logging.
3. **Graceful degradation**: detect unsupported/blocked APIs and report via `missing_signals` + `capabilities`.
4. **Deterministic schema**: populate `telemetry.network` using the canonical envelope.

### Non-Goals

- VPN/proxy/Tor/datacenter detection on the client.
- WebRTC “true IP leak detection” (modern browsers restrict/obfuscate; collecting ICE candidates is privacy sensitive).
- DNS resolver probing (not feasible safely in browser JS).
- Fraud ring clustering / “impossible travel” / graph exports (backend).

---

## User Stories

1. **As a risk engine**, I want coarse connection hints and endpoint RTT to help interpret signal quality and latency-driven anomalies.
2. **As a developer**, I want network telemetry that never triggers permission prompts and never leaks data to third parties.
3. **As an SRE**, I want transport health counters to diagnose drops, retries, and backpressure.

---

## Functional Requirements

### FR1: Connection Hints (Network Information API)

When available (`navigator.connection` / vendor-prefixed variants), collect:

- `type` (e.g., `wifi`, `cellular`, `ethernet`, `unknown`) if exposed
- `effective_type` (`slow-2g`, `2g`, `3g`, `4g`) if exposed
- `rtt_ms` (integer) if exposed
- `downlink_mbps` (number) if exposed
- `save_data` (boolean) if exposed

Rules:
- Best-effort only; do not polyfill.
- Clamp obviously invalid values (negative, NaN).
- If unavailable/blocked, add `missing_signals` entry with reason.

### FR2: Endpoint RTT (First-Party Only)

Measure round-trip time to the configured `endpoint` (kbio backend or customer on-prem endpoint) using:

- the SDK’s actual telemetry POST latency (preferred), or
- an explicit lightweight HEAD/POST ping (only if customer enables it)

Never call any third-party endpoints.

### FR3: Resource Timing Summary (Aggregated, Privacy-Safe)

If Resource Timing is available (`performance.getEntriesByType('resource')` and permitted by browser), compute an **aggregate summary** without URLs:

- count of resources sampled
- p50 (and optionally p90) of:
  - DNS time
  - connect time
  - TTFB
  - response time

Rules:
- Do not emit per-resource URLs, paths, or query strings.
- Consider only same-origin resources by default (configurable).
- Cap sampling window (e.g., last N=50 entries) and time budget (e.g., 2ms).

### FR4: WebRTC Availability (Boolean Only)

Only report whether WebRTC APIs are available:

- `signals.webrtc.available = true|false`

Do not enumerate ICE candidates, local IPs, or TURN/STUN servers in standard tiers.

---

## Wire Payload (telemetry.network)

```json
{
  "telemetry": {
    "network": {
      "fingerprint_id": "fp_net_...",
      "signals": {
        "connection": {
          "type": "wifi",
          "effective_type": "4g",
          "rtt_ms": 60,
          "downlink_mbps": 10.2,
          "save_data": false
        },
        "endpoint_rtt_ms": 128,
        "resource_timing_summary": {
          "count": 42,
          "dns_ms_p50": 0,
          "connect_ms_p50": 12,
          "ttfb_ms_p50": 84,
          "response_ms_p50": 20
        },
        "webrtc": { "available": false }
      },
      "missing_signals": [
        { "name": "connection_api", "reason": "UNAVAILABLE_OR_BLOCKED" }
      ]
    }
  }
}
```

Notes:
- `fingerprint_id` is a stable identifier for the network “observation” (how it is computed is an implementation detail; it must not require third-party calls).
- The backend enriches IP/ASN/geo and performs detections/scoring.

---

## Edge Cases & Error Scenarios

1. **Network Information API absent** (Safari/Firefox variants):
   - Add `missing_signals: [{ name: "connection_api", reason: "UNAVAILABLE_OR_BLOCKED" }]`
   - Set capabilities.network.connection_api = false

2. **Resource Timing blocked** (cross-origin restrictions / privacy modes):
   - Emit only count=0 or omit the block; record missing_signals reason.

3. **Offline mode / captive portals**:
   - Endpoint RTT may spike or fail; transmitter handles retries/backoff (see `features/sdk-transport-batching-retry.md`).
   - Network collector must never spin or hammer the endpoint.

4. **Save-Data enabled**:
   - Consider reducing collection tier / send interval (configurable).

5. **Accessibility / assistive tech**
   - Network collection must be passive; it must not break navigation, form submission, or assistive tech flows.

---

## Test Cases

### Unit

1. **Connection hint collection clamps invalid values**
   - Given: rtt = -10 or NaN
   - When: build network signals
   - Then: rtt_ms omitted or clamped to 0; diagnostics records invalid input

2. **Resource timing summary excludes URLs**
   - Given: resource entries with names containing query strings
   - When: compute summary
   - Then: no per-entry URL strings appear in payload

3. **WebRTC boolean only**
   - Given: RTCPeerConnection exists
   - When: collect
   - Then: signals.webrtc.available=true and no ICE candidates collected

### Integration

1. **No third-party calls**
   - Given: instrument fetch/XHR in test harness
   - When: SDK runs network collector
   - Then: only requests to configured endpoint occur

2. **Graceful degradation in Safari private mode**
   - Given: blocked APIs
   - When: collect network telemetry
   - Then: missing_signals populated; SDK continues sending other module telemetry

---

## Security, Privacy, & Compliance

- No third-party network calls from the browser.
- No client-side IP discovery; backend derives IP from the request.
- No per-resource URL logging; aggregate summaries only.
- Respect consent gating and tier settings from `features/privacy-consent-compliance-controls.md`.

---

## Performance Considerations

- Time budget: <= 5ms per collection tick.
- Memory: bounded sampling window for Resource Timing.
- Avoid long tasks; do heavy work only on flush/build, not per event.
