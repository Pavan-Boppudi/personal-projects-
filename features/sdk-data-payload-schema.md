# SDK Telemetry Payload Schema (Wire Format)

**Status:** Draft
**Priority:** Critical
**Owner:** kbio Engineering Team
**Created:** 2026-01-31
**Last Updated:** 2026-01-31

This document defines the canonical **wire payload** the Web SDK sends to the backend. It is designed to be:

- **Privacy-first** (no keystroke content, no DOM text, no raw sensitive fields)
- **Auditable** (consent state, suppression counters, capability matrix)
- **Efficient** (compact tuples for high-volume behavioral telemetry)
- **Fail-secure friendly** (degraded-mode reporting instead of silent failure)

Reference JSON Schema: `schemas/kbio-telemetry-payload.schema.json`

---

## 1) Envelope (Top-Level)

All telemetry is sent as an envelope containing identity, privacy/capabilities, and module payloads.

### Required Fields

- `schema_version`: string (e.g., `kbio.telemetry.v1`)
- `payload_id`: UUID string
- `app_id`: string (kbio application id)
- `sdk`: SDK identity and runtime info (version, instance id)
- `created_at`: ISO-8601 string (UTC)
- `mode`: `continuous` | `single_event`
- `identity`: identity context (device/session/user hashes)
- `context`: page + environment context
- `privacy`: consent + minimization + suppression audit record
- `capabilities`: runtime capability matrix + reasons
- `telemetry`: module payloads (keyboard/mouse/device/network)

### Optional Fields

- `action`: string (only for `single_event` mode)
- `action_timestamp_ms`: integer (Unix ms)
- `collection_window`: `{ start_ms, end_ms }`
- `transport`: queue/send metadata (attempts, queued_at, sent_at)
- `diagnostics`: counters and last error codes (privacy-safe)
- `integrity`: non-secret integrity metadata (payload hash, event counts)

---

## 1.0) Wire Invariants (Non-Negotiable)

1. **Snake_case on the wire**: internal SDK types may use camelCase; serialized payload must be snake_case.
2. **Idempotency**: `payload_id` is stable across retries; backend dedupes by `payload_id` (and/or `X-Idempotency-Key`).
3. **URL safety**: `context.page.url` strips query/hash by default.
4. **Consent + tier are always present**: `privacy.consent_state` and `privacy.collection_tier` are required.
5. **Degraded-mode is explicit**: missing/blocked probes are described via `missing_signals` and capability booleans.

---

## 1.1) Full Example Payload (Continuous Mode)

```json
{
  "schema_version": "kbio.telemetry.v1",
  "payload_id": "b6b4f3f0-4c67-4c76-9cf3-9b0c2f3a6d2d",
  "app_id": "app_123",
  "sdk": { "name": "kbio-web", "version": "1.0.0", "instance_id": "c7f6f5a2-8d3d-44a6-9c4a-7d39f6e2a111" },
  "created_at": "2026-01-31T20:15:13.000Z",
  "mode": "continuous",
  "collection_window": { "start_ms": 1738360000000, "end_ms": 1738360010000 },
  "identity": { "device_id": "dev_...", "session_id": "sess_...", "session_pulse": 12 },
  "context": { "page": { "url": "https://example.com/login", "title": "Login", "referrer": "https://example.com/" } },
  "privacy": { "consent_state": "granted", "collection_tier": "standard", "respect_privacy_signals": true, "privacy_signals": { "dnt": false, "gpc": false } },
  "capabilities": { "browser": { "name": "safari", "version": "17.2" }, "storage": { "local_storage": true, "indexed_db": false, "reason": "blocked" } },
  "telemetry": {
    "keyboard": { "batch_id": "kb_k_...", "events": [[11, "NAV_EDIT", "ENTER", 1738360000000, 1234.12, 1235.01, 0.5, "STD", 0]] },
    "mouse": { "batch_id": "kb_m_...", "gestures": [[1738360000123, 412, 512.0, 420.5, 1.24, 2.11, 0.18, 0.03, 1.22, 0.13, 0.01, 1]] },
    "device": { "fingerprint_id": "fp_dev_...", "signals": { "screen": { "width": 1440, "height": 900, "pixel_ratio": 2 } } },
    "network": { "fingerprint_id": "fp_net_...", "signals": { "connection": { "effective_type": "4g", "rtt_ms": 60 } } }
  },
  "integrity": { "byte_size": 42112, "payload_sha256": "sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef", "event_counts": { "keyboard": 1, "mouse": 1 } }
}
```

---

## 2) Identity Block

The SDK must avoid sending raw PII. Identity is represented as stable ids plus **hashed** user identifiers.

```json
{
  "identity": {
    "device_id": "dev_...",
    "session_id": "sess_...",
    "session_pulse": 12,
    "user": {
      "user_id_hash": "sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
      "user_handle_hash": "sha256:abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789"
    }
  }
}
```

Rules:

- `user_id_hash` / `user_handle_hash` are optional (pre-login may have none).
- Never include username/email in cleartext. Preferred: customer computes an HMAC server-side and passes a stable hash. Minimum: SHA-256 of a stable identifier (note: unsalted hashes of emails can be vulnerable to dictionary attacks; avoid).

---

## 2.1) SDK Block

```json
{
  "sdk": {
    "name": "kbio-web",
    "version": "1.0.0",
    "instance_id": "c7f6f5a2-8d3d-44a6-9c4a-7d39f6e2a111"
  }
}
```

Rules:
- `instance_id` is generated once per page load and used to correlate diagnostics.
- Backend uses `payload_id` as an idempotency key (duplicate payload_id must be ignored).

---

## 3) Privacy Block (Audit Record)

Canonical structure (safe to log; contains no raw telemetry):

```json
{
  "privacy": {
    "consent_state": "granted",
    "consent_source": "cmp:oneTrust",
    "consent_updated_at": "2026-01-31T20:15:10.000Z",
    "collection_tier": "standard",
    "respect_privacy_signals": true,
    "privacy_signals": { "dnt": false, "gpc": false },
    "suppression": {
      "keyboard_suppressed_events": 12,
      "mouse_suppressed_windows": 3,
      "redacted_elements_seen": 5
    }
  }
}
```

---

## 4) Capabilities Block

Used for graceful degradation and backend interpretation.

```json
{
  "capabilities": {
    "browser": { "name": "safari", "version": "17.2" },
    "storage": { "local_storage": true, "indexed_db": false, "reason": "blocked" },
    "graphics": { "canvas": true, "webgl": true, "webgl2": false },
    "audio": { "webaudio": true },
    "network": { "webrtc": false, "resource_timing": true, "connection_api": false },
    "input": { "pointer": true, "touch": true, "keyboard": true }
  }
}
```

---

## 5) Telemetry Modules

### 5.1 Keyboard Telemetry

High-volume data is represented as compact **tuples**. The SDK must never include:
- typed characters
- `event.key`
- `event.code`
- DOM input values

```json
{
  "telemetry": {
    "keyboard": {
      "batch_id": "kb_k_...",
      "events": [
        [11, "NAV_EDIT", "ENTER", 1738360000000, 1234.12, 1235.01, 0.5, "STD", 0],
        [4, "ALPHA", "ALPHA", 1738360000000, 1300.22, 1301.02, 0.5, "STD", 8]
      ]
    }
  }
}
```

Tuple fields (fixed length 9):
1. `zone_id` (int)
2. `zone_type` (string enum)
3. `key_class` (string enum)
4. `origin_ts_ms` (int)
5. `keydown_ts_ms` (number, `performance.now()`-based)
6. `keyup_ts_ms` (number)
7. `pressure` (number 0..1)
8. `source` (string enum)
9. `flags` (int bitmask)

### 5.2 Mouse/Gesture Telemetry

Also represented as fixed-length tuples. Raw coordinates are not transmitted if the module is configured for privacy-safe aggregation.

```json
{
  "telemetry": {
    "mouse": {
      "batch_id": "kb_m_...",
      "gestures": [
        [1738360000123, 412, 512.0, 420.5, 1.24, 2.11, 0.18, 0.03, 1.22, 0.13, 0.01, 1]
      ]
    }
  }
}
```

Tuple fields (fixed length 12):
1. `origin_ts_ms` (int, Unix ms)
2. `duration_ms` (int)
3. `path_length_px` (number)
4. `displacement_px` (number)
5. `avg_velocity_px_ms` (number)
6. `peak_velocity_px_ms` (number)
7. `peak_accel_px_ms2` (number)
8. `jerk_energy` (number)
9. `curvature_ratio` (number)
10. `tremor` (number)
11. `overshoot` (number)
12. `click_type` (int, 0..10)

Optional (recommended): `telemetry.mouse.batch_aggregates` as a privacy-safe summary used for backend interpretation without needing raw movement points.

### 5.3 Device Telemetry

Device signals are large and browser-dependent. The wire schema supports a flexible `signals` object plus explicit `missing_signals` reasons for auditability.

```json
{
  "telemetry": {
    "device": {
      "fingerprint_id": "fp_dev_...",
      "signals": {
        "screen": { "width": 1440, "height": 900, "pixel_ratio": 2 },
        "navigator": { "hardware_concurrency": 8, "device_memory_gb": 8 }
      },
      "missing_signals": [
        { "name": "webgl2", "reason": "UNAVAILABLE_OR_BLOCKED" }
      ]
    }
  }
}
```

Recommended `missing_signals.reason` values:
- `UNAVAILABLE_OR_BLOCKED`
- `THREW`
- `TIMEOUT`
- `DISABLED_BY_TIER`
- `DISABLED_BY_CONFIG`
- `CONSENT_DENIED`

### 5.4 Network Telemetry

Network telemetry must avoid leaking raw IP to third parties. It should prefer coarse characteristics and backend enrichment.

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
        "resource_timing_summary": { "count": 42, "dns_ms_p50": 0, "connect_ms_p50": 12, "ttfb_ms_p50": 84, "response_ms_p50": 20 },
        "webrtc": { "available": false }
      },
      "missing_signals": [
        { "name": "webrtc_local_ips", "reason": "UNAVAILABLE_OR_BLOCKED" }
      ]
    }
  }
}
```

---

### 5.5 Application Events (Optional)

If customers want to attach **explicit, allowlisted** application events (e.g., “checkout_started”, “password_change_submitted”) without waiting for backend wiring, the SDK may include a bounded list under `telemetry.app`.

Rules:
- No raw PII (no emails, usernames, addresses).
- No DOM content or page text.
- Keep `props` small and allowlisted; max string length 256.

```json
{
  "telemetry": {
    "app": {
      "events": [
        { "name": "login_attempt", "ts_ms": 1738360000123, "props": { "flow": "password", "step": 2 } }
      ]
    }
  }
}
```

---

## 6) Prohibited Data (Hard Rules)

The SDK must not transmit any of the following:

- keystroke contents (characters), raw key identity (`event.key`, `event.code`)
- DOM text, innerHTML, page content, or selectors that reveal content
- input values (including passwords), clipboard contents
- screen recordings, screenshots, audio/video streams
- third-party-derived reputation results from the browser (backend-only)

---

## 7) URL + Referrer Normalization (PII Safety)

URLs can contain PII in query strings and fragments. By default:
- SDK sends `context.page.url` as origin + pathname only (strip `?query` and `#hash`)
- SDK sends `referrer` only when explicitly enabled and similarly normalized
- If customers need specific query parameters, support an allowlist (never send full query by default)

---

## 8) Integrity Metadata (Optional, Recommended)

Integrity metadata is **non-secret** (does not prove authenticity) but improves debuggability and corruption detection:

```json
{
  "integrity": {
    "byte_size": 42112,
    "payload_sha256": "sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
    "event_counts": { "keyboard": 120, "mouse": 18 },
    "dropped_counts": { "keyboard": 3, "mouse": 0 }
  }
}
```

---

## 8.1 Transport Metadata (Optional, Recommended)

Transport is for delivery/debuggability only (never required for backend scoring).

```json
{
  "transport": {
    "attempt": 2,
    "queued_at": "2026-01-31T20:15:12.000Z",
    "sent_at": "2026-01-31T20:15:13.000Z",
    "latency_ms": 128,
    "http_status": 202,
    "used_send_beacon": false,
    "used_fetch_keepalive": true
  }
}
```

---

## 8.2 Diagnostics (Optional, Recommended)

Diagnostics are privacy-safe counters and last-error metadata. They must never include secrets (`api_key`) or raw input content.

```json
{
  "diagnostics": {
    "sdk_uptime_ms": 93210,
    "collector_status": { "keyboard": "ok", "mouse": "ok", "device": "degraded", "network": "ok" },
    "counters": { "keyboard_events": 120, "mouse_gestures": 18, "payloads_sent": 4 },
    "last_error": { "code": "NETWORK_TIMEOUT", "message": "POST /telemetry timed out", "at": "2026-01-31T20:15:13.000Z" }
  }
}
```

---

## 9) Versioning

- `schema_version` is required on every payload.
- Changes that break compatibility require a new schema version (e.g., `kbio.telemetry.v2`).
- Backend must support multiple schema versions during migrations.
