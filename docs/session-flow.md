# Session Flow & Identity Checks (Web SDK)

**Status:** Draft  
**Owner:** KBio Engineering Team  
**Last Updated:** 2026-02-01

This document explains how a **real SDK session** is created, how `device_client_id` is resolved, how optional user hashes are applied, and how `session_pulse` starts at `0` and increments per payload.

---

## 1) Session initialization (device + session + pulse)

```mermaid
sequenceDiagram
  autonumber
  participant App as Integrator App
  participant SDK as KBio SDK
  participant LS as localStorage/IndexedDB

  App->>SDK: initialize(config)
  SDK->>LS: resolve device_id (localStorage → IndexedDB → cookie)
  alt storage available
    LS-->>SDK: device_id
  else storage blocked
    SDK-->>SDK: device_id = in-memory UUID
  end
  SDK-->>SDK: session_id = UUID (tab scope)
  SDK-->>SDK: session_pulse = 0
```

**Key points:**
- `device_client_id` is derived from `identity.device_id` and resolved at init.
- If `identify()` is called, `identity.user.*` is included in payloads.
- `session_id` is per tab/page lifetime.
- `session_pulse` starts at **0** and increments once per payload.

---

## 2) Optional user identity (explicit only)

```mermaid
sequenceDiagram
  autonumber
  participant App as Integrator App
  participant SDK as KBio SDK

  App->>SDK: identify({ user_id_hash, user_handle_hash })
  SDK-->>SDK: store identity.user (hashed only)
  Note over SDK: Never reads DOM or tokens
```

If `identify()` is **not** called, `identity.user` is omitted from payloads.

---

## 3) Continuous authentication payload flow

```mermaid
sequenceDiagram
  autonumber
  participant Timer as Auto-send Timer
  participant SDK as KBio SDK
  participant API as Backend API

  Timer->>SDK: tick (sendInterval)
  SDK-->>SDK: session_pulse += 1
  SDK-->>SDK: build payload (identity + telemetry)
  SDK->>API: POST /telemetry-batches
  API-->>SDK: 200 OK
  SDK-->>SDK: clear buffers
```

---

## 4) Single-event payload flow

```mermaid
sequenceDiagram
  autonumber
  participant UI as User Action
  participant SDK as KBio SDK
  participant API as Backend API

  UI->>SDK: critical action event
  SDK-->>SDK: session_pulse += 1
  SDK-->>SDK: build payload (action + action_timestamp_ms)
  SDK->>API: POST /telemetry-batches
  API-->>SDK: 200 OK
  SDK-->>SDK: clear buffers
```

---

## 5) If collection is disabled for a page

When `collectionDisabledRoutes` matches the current route:

- No keyboard/mouse/device/network data is collected.
- No continuous auto-send timer starts.
- Critical-action transmission is disabled.

This is intended for sensitive routes (e.g., `/login/*`, `/settings/security/*`).
