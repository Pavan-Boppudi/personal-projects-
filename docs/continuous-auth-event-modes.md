# Continuous Authentication & Event Modes (Web SDK)

**Status:** Draft  
**Owner:** KBio Engineering Team  
**Last Updated:** 2026-02-01

This document describes the SDK transmission manager that supports:

- **Continuous authentication mode** (auto‑send every N seconds)
- **Single event mode** (send only on critical actions)
- **Hybrid mode** (both enabled)

---

## Config

```ts
initialize({
  collectionDisabledRoutes: ["/login/*", "/settings/security/*"],
  transmission: {
    enabled: true,
    autoSend: true,
    sendIntervalMs: 10000,
    endpointPath: "/telemetry-batches",
    continuousAuthDisabledRoutes: ["/login/*", "/signup/*"],
    criticalActions: [
      { name: "login_attempt", selector: "#loginBtn", event: "click" }
    ],
    pageConfigs: [
      {
        urlPattern: "/login",
        match: "prefix",
        overrides: { autoSend: false }
      },
      {
        urlPattern: "/dashboard",
        match: "prefix",
        overrides: { autoSend: true, sendIntervalMs: 10000 }
      }
    ],
    pauseOnHidden: true
  }
});
```

Notes:
- `collectionDisabledRoutes` disables **all** SDK data collection on those pages (telemetry + auto-capture).  
- `continuousAuthDisabledRoutes` disables **only** the continuous timer; critical actions still work.
- Route patterns support `*` wildcards (e.g., `/login/*`).

---

## Mermaid: transmission flow

```mermaid
flowchart TD
  A[SDK Init] --> B[Resolve identity + session]
  B --> C{collectionDisabledRoutes match?}
  C -- Yes --> D[Stop collectors + timers]
  C -- No --> E[Attach keyboard/mouse collectors]
  E --> F{continuousAuthDisabledRoutes match?}
  F -- Yes --> G[Disable auto-send timer]
  F -- No --> H[Start auto-send timer]
  H --> I[Periodic transmit]
  G --> J[Critical action listener only]
  J --> K[Single-event transmit]
  I --> L[Clear buffers on success]
  K --> L
```

---

## Transmission modes

### Continuous

Auto‑sends all buffered behavioral telemetry at `sendIntervalMs`:

- keyboard tuples
- mouse gestures
- device snapshot (if available)
- network snapshot

### Single event

Sends immediately when a critical action is triggered (selector match):

- `mode: "single_event"`
- `action: "<name>"`
- `action_timestamp_ms: <unix_ms>`

### Hybrid

Both timers and critical action listeners run simultaneously.

---

## Payload (telemetry-batches)

```json
{
  "org_id": 1,
  "workspace_id": 1,
  "device_client_id": "dev_...",
  "session_id": "sess_...",
  "session_pulse": 12,
  "mode": "continuous",
  "payload": {
    "schema_version": "kbio.telemetry.v1",
    "payload_id": "uuid",
    "app_id": "demo-app",
    "sdk": { "name": "kbio-web", "version": "0.1.0", "instance_id": "sdk_..." },
    "created_at": "2026-02-01T12:00:00Z",
    "mode": "continuous",
    "collection_window": { "start_ms": 1738360000000, "end_ms": 1738360010000 },
    "identity": { "device_id": "dev_...", "session_id": "sess_...", "session_pulse": 12 },
    "context": { "page": { "url": "https://example.com/login" } },
    "privacy": { "consent_state": "granted", "collection_tier": "standard" },
    "capabilities": { "input": { "keyboard": true, "touch": false } },
    "telemetry": {
      "keyboard": { "batch_id": "kb_k_...", "events": [] },
      "mouse": { "batch_id": "kb_m_...", "gestures": [] },
      "device": { "fingerprint_id": "fp_dev_..." },
      "network": { "fingerprint_id": "fp_net_..." }
    }
  }
}
```

---

## Notes

- Buffers are cleared **only after successful transmission**.
- When a transmission fails, data is preserved and retried on the next interval/action.
- Timer pauses when the tab is hidden (if `pauseOnHidden=true`).
