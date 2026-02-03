# Session & Identity Management (Web SDK)

**Status:** Draft  
**Priority:** Critical  
**Owner:** KBio Engineering Team  
**Created:** 2026-01-30  
**Last Updated:** 2026-02-01

This document defines how the Web SDK produces stable, privacy‑safe identifiers used by all collectors and by the canonical wire payload.

---

## Summary

The SDK maintains:

- **device id** (`identity.device_id`): best‑effort persistent across sessions
- **session id** (`identity.session_id`): per‑tab lifetime
- **session pulse** (`identity.session_pulse`): monotonic counter per payload
- **user hashes** (`identity.user.*`): optional, explicitly provided by the integrator

---

## Goals

1. **Privacy‑first identity**
   - No DOM scraping
   - No JWT parsing
   - No cookie/localStorage scanning for identities
2. **Reliable correlation primitives**
   - device_id for long‑term correlation
   - session_id + pulse for ordering and integrity
3. **Fail‑secure**
   - Storage failures degrade gracefully and are exposed via diagnostics/capabilities

---

## Device ID lifecycle

**Generation:** UUIDv4 on first init.  
**Persistence (best‑effort):**

1. localStorage (`kbio_device_id`)
2. IndexedDB fallback (opt‑in, default enabled)
3. Cookie (opt‑in, default off)

**Config:**

```ts
initialize({
  identity: {
    useIndexedDb: true,
    useCookie: false,
    cookieDays: 730
  }
});
```

If all storage paths are blocked, the SDK uses an in‑memory device id for the page lifetime.

---

## Session ID lifecycle

- Generated on first init (UUIDv4).
- Stored in sessionStorage best‑effort (`kbio_session_id`).
- Reset on tab close, hard reload, or `kbio.reset()`.

---

## Session pulse

- Starts at `0`
- Incremented **once per payload** (metrics/logs and telemetry batches)
- Resets to `0` on overflow (`>= Number.MAX_SAFE_INTEGER`) and logs a diagnostic warning

---

## User identity (explicit hashes only)

The SDK never attempts to infer or scrape user identifiers.  
The integrating app must pass **hashed** values explicitly:

```ts
kbio.identify({
  user_id_hash: "sha256:...",
  user_handle_hash: "sha256:..."
});

kbio.clearIdentity();
```

---

## Diagnostics & capability notes

The SDK exposes identity diagnostics via `kbio.getDiagnostics()`:

- `identity.device_id_source`: `"local_storage" | "indexed_db" | "cookie" | "memory"`
- `identity.storage_failures`: number
- `identity.identify_calls`: number
- `identity.clear_identity_calls`: number

Storage failure reasons are reflected in `capabilities.storage.*_reason`.

---

## Payload shape (identity block)

```json
{
  "identity": {
    "device_id": "dev_...",
    "session_id": "sess_...",
    "session_pulse": 12,
    "user": {
      "user_id_hash": "sha256:...",
      "user_handle_hash": "sha256:..."
    }
  }
}
```

`identity.user` is omitted when unset.
