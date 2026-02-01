# US-7: Integrity metadata

**Feature**: SDK Telemetry Payload Schema (Wire Format)
**Size**: M
**Phase**: V1
**Dependencies**: US-1

## Description

As an ingestion pipeline, I need optional integrity metadata (byte size, hash, event/dropped counts) so I can detect corruption and interpret partial telemetry without treating it as a complete picture, while keeping integrity metadata strictly non-secret and privacy-safe.

## Acceptance Criteria

- [ ] `integrity.byte_size` is present when integrity block is included.
- [ ] `integrity.event_counts` includes counts for present modules (keyboard/mouse/etc.).
- [ ] `integrity.dropped_counts` includes counts for drops due to caps/backpressure (per module).
- [ ] `integrity.payload_sha256` is optional and, when included, is `sha256:`-prefixed hex of the serialized body bytes.
- [ ] Integrity metadata must never be treated as proof of authenticity; it is non-secret and for debugging/corruption detection only.

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Byte Size

- [ ] **Compute UTF-8 byte size** (S) - Measure serialized JSON bytes reliably (not string length).
- [ ] **Attach to integrity block** (XS) - `integrity.byte_size`.

### Counts

- [ ] **Aggregate event counts** (S) - e.g., keyboard events length, mouse gestures length, app events length.
- [ ] **Aggregate dropped counts** (S) - From controller/collectors: `integrity.dropped_counts`.

### Optional Hash

- [ ] **Compute SHA-256 on bytes** (M) - Hash the serialized payload bytes; prefix with `sha256:`.
- [ ] **Guard performance** (S) - Only compute hash when enabled (debug/staging) or when budget allows.

### Diagnostics

- [ ] **Counters** (S) - `integrity.hash_computed`, `integrity.hash_skipped_budget`.
- [ ] **Reason codes** (S) - `HASH_DISABLED`, `HASH_BUDGET_EXCEEDED`.

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Byte Size & Counts

- **TC-001**: Serialize payload; verify `integrity.byte_size` matches measured UTF-8 bytes.
- **TC-002**: Known telemetry counts; verify `event_counts` matches module arrays.
- **TC-003**: Drops recorded; verify `dropped_counts` matches controller counters.

### Hash

- **TC-010**: Hash enabled; compute `payload_sha256`; verify stable for same byte-identical payload.
- **TC-011**: Hash disabled; verify field omitted and reason code recorded (if tracked).

### Privacy / Non-secret

- **TC-020**: Verify integrity block contains only counts/bytes/hash and no raw telemetry content duplication.

### Additional Coverage (Audit)

- **TC-EX-001**: US-7: Integrity metadata works in default configuration without errors.
- **TC-EX-002**: US-7: Integrity metadata works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-7: Integrity metadata produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-7: Integrity metadata throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-7: Integrity metadata stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-7: Integrity metadata (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-7: Integrity metadata degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-7: Integrity metadata degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Integrity metadata is for debuggability; do not confuse it with cryptographic authenticity.
