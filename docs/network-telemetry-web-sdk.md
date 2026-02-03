# Network Telemetry Data Collection (Web SDK)

**Status:** Draft  
**Priority:** High  
**Owner:** KBio Engineering Team  
**Created:** 2026-01-30  
**Last Updated:** 2026-02-01

This document defines the Web SDK network telemetry collector and the `network_alpha` payload stored by the backend. The collector is **client‑only** and **privacy‑safe**. IP/ASN/geo and risk scoring are backend responsibilities.

---

## Summary

Collect lightweight network characteristics and timing hints that:

- help interpret behavioral biometrics (latency impacts cadence),
- support delivery health (endpoint RTT),
- provide coarse environment signals (Save‑Data, effective type),
- enable backend enrichment (server sees IP/ASN/etc).

No third‑party calls are made from the browser.

---

## Config

```ts
initialize({
  networkTelemetry: {
    enabled: true,
    endpointPath: "/network-alpha",
    includeConnectionInfo: true,
    includeEndpointRtt: true,
    includeResourceTiming: true,
    includeWebrtc: true,
    resourceTiming: {
      sampleLimit: 50,
      sameOriginOnly: true,
      includeP90: false
    }
  }
});
```

---

## Wire payload (network_alpha)

```json
{
  "device_client_id": "dev_...",
  "fingerprint_id": "fp_net_...",
  "network_alpha_payload": {
    "telemetry": {
      "network": {
        "fingerprint_id": "fp_net_...",
        "signals": {
          "connection": {
            "type": "wifi",
            "effective_type": "4g",
            "rtt_ms": 60,
            "downlink_mbps": 10.2,
            "downlink_max_mbps": 50,
            "is_cellular": false,
            "is_mobile": false,
            "save_data": false
          },
          "online": true,
          "wifi": { "ssid": null, "status": "unavailable_in_browser" },
          "vpn": { "status": "unavailable_in_browser" },
          "proxy": { "status": "unavailable_in_browser" },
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
  },
  "org_id": 1,
  "workspace_id": 1
}
```

---

## Privacy & compliance

- No client‑side IP discovery.
- No third‑party network calls from the browser.
- Resource timing is aggregated (no URLs).

---

## Known limitations

- Network Information API is not available in all browsers (Safari/Firefox).
- Resource Timing can be blocked by privacy modes.
- WiFi SSID, VPN status, and proxy configuration are not exposed to browser JavaScript.
