# US-3: Flush semantics + page-exit delivery

**Feature**: SDK Transport (Batching, Queueing, Retry, Backpressure)
**Size**: L
**Phase**: MVP
**Dependencies**: US-1

## Description

As a security engineer, I want `kbio.flush()` and best-effort page-exit sending so critical actions can trigger immediate delivery without blocking unload.

## Acceptance Criteria

- [ ] `kbio.flush({ timeoutMs? })` attempts to send queued payloads oldest-first and returns `{ sent, failed }`
- [ ] On `pagehide`/`visibilitychange`, SDK attempts best-effort send using `sendBeacon` or `fetch({ keepalive:true })`
- [ ] Unload is never blocked; failures leave payload queued when storage allows
- [ ] Payload splitting occurs when buffer exceeds `max_batch_bytes`

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Implement `flush()` API (M)
  - Snapshot buffers into one or more payloads under max_batch_bytes
  - Send queued entries oldest-first
  - Return summary without throwing on partial failure by default

- [ ] Implement exit handlers (M)
  - Register `pagehide`, `visibilitychange`, and `pageshow(persisted)` as needed
  - Use sendBeacon for small payloads; fallback to keepalive fetch

- [ ] Implement payload splitting (S)
  - Split large buffered data into multiple envelopes
  - Preserve ordering metadata via session_pulse

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.
- [ ] **Cross-browser validation** (S) - Verify behavior on Chrome/Firefox/Safari and record known quirks.
- [ ] **Telemetry/schema validation** (S) - Ensure output conforms to schema and stays within byte budgets.

## Test Cases

### Happy Path

- **TC-001**: flush sends queued payloads and returns counts
- **TC-002**: pagehide triggers best-effort send without blocking
- **TC-003**: sendBeacon path used when available and payload small
- **TC-004**: keepalive fetch path used when sendBeacon unavailable
- **TC-005**: Large buffer is split into multiple payloads <= max_batch_bytes

### Error Cases

- **TC-010**: keepalive fetch fails => payload remains queued (when storage allowed)
- **TC-011**: sendBeacon returns false => fallback behavior is applied and no crash
- **TC-012**: flush times out => returns partial counts; diagnostics records timeout

### Edge Cases

- **TC-020**: BFCache restore does not duplicate exit handlers/timers
- **TC-021**: flush invoked concurrently dedupes/serializes sends to avoid parallel queue drains

### Performance Tests

- **TC-030**: exit handler work is minimal (<5ms); no long tasks

### Security/Privacy Tests

- **TC-040**: flush does not send when consent denied (if privacy gating enabled)
- **TC-041**: exit payload respects payload size caps to preserve delivery probability

### Additional Coverage (Audit)

- **TC-EX-001**: US-3: Flush semantics + page-exit delivery works in default configuration without errors.
- **TC-EX-002**: US-3: Flush semantics + page-exit delivery works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-3: Flush semantics + page-exit delivery produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-3: Flush semantics + page-exit delivery throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-3: Flush semantics + page-exit delivery stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- For page-exit, prefer sending a compact, minimal-tier payload rather than flushing a huge backlog.
