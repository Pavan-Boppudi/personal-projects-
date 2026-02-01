# SDK Multi-Tab Coordination (Web SDK)

**Status:** Draft  
**Priority:** Medium  
**Owner:** kbio Engineering Team  
**Created:** 2026-01-31  
**Last Updated:** 2026-01-31  

This feature defines how the Web SDK behaves when the same origin has multiple tabs open. It prevents duplicate work (double flush, duplicate timers) and improves reliability when storage availability differs across tabs.

---

## Overview

### Goals

1. Avoid “N tabs => N flushers” spikes and duplicate sends.
2. Keep semantics deterministic: each tab has its own `session_id`, but shared resources (queue/leader) behave predictably.
3. Stay safe in restricted environments (no BroadcastChannel, storage blocked, BFCache).

### Non-Goals

- Sharing user identity across tabs automatically.
- Cross-origin coordination.

---

## Behavior Model

### Tab Identity

- Each tab has a unique `identity.session_id` and its own `identity.session_pulse`.
- Tabs may share a best-effort `identity.device_id` via storage (or via broadcast).

### Leader Election (Optional, Recommended)

When enabled, the SDK attempts to elect a single “leader” tab per origin to:

- perform background flush of the persistent queue
- run periodic health checks

Non-leader tabs:
- continue collecting local buffers
- enqueue payloads into the queue store (if shared)
- may still perform action-triggered flush for critical actions (configurable)

Preferred mechanisms (in order):
1. `BroadcastChannel("kbio")` (fast, explicit)
2. `storage` events on `localStorage` key updates
3. Fallback: no coordination (safe, but potentially more work)

Leader lease:
- leader writes a short-lived lease key (e.g., `kbio_leader_lease`) with expiry timestamp
- renew every few seconds while visible
- on `pagehide`, leader releases lease best-effort

### Configuration

```ts
kbio.init({
  app_id: "...",
  api_key: "...",
  endpoint: "...",
  transport: { enable_multitab_leader: true }, // legacy toggle (still supported)
  multitab: {
    enabled: true,
    lease_ttl_ms: 5000,
    renew_interval_ms: 2000,
    claim_jitter_ms: 200,
    visibility_preference: true,
    visibility_hysteresis_ms: 200,
    hidden_policy: "relinquish", // or "backoff"
    hidden_backoff_multiplier: 3,
    allow_non_leader_critical_flush: false,
    device_id_sharing: true
  }
});
```

Notes:
- If `BroadcastChannel` is unavailable, the SDK falls back to storage-based coordination when possible.
- When coordination is unavailable, the SDK safely falls back to “no coordination” mode.

---

## Integration Points

- Identity: `features/session-identity-management.md`
- Transport/queue: `features/sdk-transport-batching-retry.md`
- Cross-browser constraints: `features/cross-browser-cross-device-support.md`

---

## Edge Cases

1. **BFCache restore**
   - On `pageshow` with `persisted=true`, re-check lease and avoid double timers.

2. **Storage blocked in one tab**
   - Tab without storage runs in degraded mode but may receive `device_id` over BroadcastChannel from another tab.

3. **Leader tab crashes**
   - Lease expires; another tab becomes leader.

4. **Race at startup**
   - Use random jitter before claiming lease to reduce collisions.

---

## Test Cases

1. **Single leader under 3 tabs**
   - Given: 3 tabs open
   - When: coordination enabled
   - Then: exactly one tab runs background flush; others back off

2. **Leader handoff**
   - Given: leader tab closes
   - When: lease expires
   - Then: another tab becomes leader within bounded time

3. **No identity sharing unless explicit**
   - Given: identify() called in one tab only
   - When: other tab sends payload
   - Then: payload has no `identity.user` fields

---

## Accessibility

- Coordination must not change user input behavior or navigation; it is transport/identity-only.
