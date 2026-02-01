# US-4: Idempotent delivery invariant enforcement

**Feature**: SDK Data Collection Hardening (Unbreakable Mode)
**Size**: S
**Phase**: MVP
**Dependencies**: Transport

## Description

As a backend risk system, I need every telemetry payload to be idempotent so that retries never create duplicate records or inconsistent bodies, and the backend can safely dedupe by `payload_id` / `X-Idempotency-Key` even under flaky networks and unload scenarios.

## Acceptance Criteria

- [ ] Every payload has a globally unique `payload_id` (UUID) generated once when the payload is created.
- [ ] Retries resend the same `payload_id` and the same serialized request body (byte-for-byte stable for all scoring-relevant fields).
- [ ] Transport sends `X-Idempotency-Key: {payload_id}` (or equivalent) on every attempt.
- [ ] Payload creation is separated from send attempts:
  - build → enqueue → send → retry (no rebuild on retry)
- [ ] Any optional “attempt” metadata that changes per retry is recorded in local diagnostics (or a separate mechanism) rather than mutating the payload body after enqueue.
- [ ] Failures do not crash the host app; diagnostics track attempt counts and outcomes without leaking payload contents.

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Payload Lifecycle (Immutable After Enqueue)

- [ ] **Define `QueuedPayload` shape** (S) - `{payload_id, created_at, body_json, byte_size, enqueue_ts, attempt_count}`.
- [ ] **Generate `payload_id` at build time** (XS) - UUID v4/crypto.randomUUID.
- [ ] **Freeze immutable payload body** (S) - Store serialized JSON (string or Uint8Array) in the queue; do not rebuild from live state.

### Stable Serialization

- [ ] **Use deterministic serialization** (M) - Ensure stable object key ordering if needed for byte-for-byte stability.
- [ ] **Exclude time-varying fields from immutable body** (S) - Do not inject attempt-specific timestamps into the body after enqueue.
- [ ] **Validate immutability contract** (S) - Guardrails to prevent collectors from mutating already-enqueued payload objects.

### Transport Integration

- [ ] **Attach idempotency header** (S) - Always set `X-Idempotency-Key` to `payload_id`.
- [ ] **Retry semantics** (S) - On transient failures, resend same `body_json` and header.
- [ ] **Dedup-safe response handling** (S) - If backend returns “duplicate” (e.g., 409/202 semantics), treat as success and drop from queue.

### Diagnostics

- [ ] **Counters** (S) - `transport.payloads_enqueued`, `transport.payloads_sent`, `transport.retries`, `transport.dedup_acks`.
- [ ] **Reason codes** (S) - `RETRY_TRANSIENT`, `DEDUP_ACK`, `SEND_TIMEOUT`, `SEND_ABORTED`.

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Idempotency Core

- **TC-001**: Enqueue payload, fail first send, retry; verify same `payload_id` and same `X-Idempotency-Key`.
- **TC-002**: Verify serialized request body is byte-identical across retries.
- **TC-003**: Verify queue does not rebuild payload from live collectors on retry.

### Backend Dedup Handling

- **TC-010**: Backend responds with dedup/duplicate semantics; verify SDK treats it as success and drops payload from queue.
- **TC-011**: Backend responds 202 then network drops; retry occurs; verify backend sees duplicate payload_id and SDK resolves cleanly.

### Edge Cases

- **TC-020**: Two distinct payloads created; verify payload_id uniqueness (no collision) and headers differ.
- **TC-021**: App crash/reload with persisted queue (if applicable); verify payload_id preserved and retries still idempotent.

### Privacy / Safety

- **TC-030**: Verify diagnostics do not log payload body or sensitive telemetry when retries occur.

### Additional Coverage (Audit)

- **TC-EX-001**: US-4: Idempotent delivery invariant enforcement works in default configuration without errors.
- **TC-EX-002**: US-4: Idempotent delivery invariant enforcement works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-4: Idempotent delivery invariant enforcement produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-4: Idempotent delivery invariant enforcement throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-4: Idempotent delivery invariant enforcement stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-4: Idempotent delivery invariant enforcement (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Treat “idempotent payload body” as a first-class invariant: build once, then replay safely until acknowledged.
