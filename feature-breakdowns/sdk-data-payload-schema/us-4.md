# US-4: Idempotency + payload_id stability across retries

**Feature**: SDK Telemetry Payload Schema (Wire Format)
**Size**: S
**Phase**: MVP
**Dependencies**: Transport

## Description

As a backend engineer, I need a strict idempotency contract in the wire schema so that retries never create duplicate records and every payload can be deduped safely by `payload_id` (and optionally by `X-Idempotency-Key`).

## Acceptance Criteria

- [ ] `payload_id` is required and globally unique per payload.
- [ ] If a payload is retried, it must keep the same `payload_id`.
- [ ] Backend can dedupe by `payload_id` regardless of transport retries.
- [ ] If idempotency header is used, it must equal `payload_id` (`X-Idempotency-Key`).
- [ ] The SDK treats `payload_id` as immutable: it is assigned at payload build/enqueue and never changes.

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Schema Contract

- [ ] **Document idempotency invariant** (XS) - “payload_id stable across retries”.
- [ ] **Align transport header** (S) - Require `X-Idempotency-Key = payload_id` for all sends.

### Builder/Transport Integration

- [ ] **Generate `payload_id` at build time** (XS) - UUID v4.
- [ ] **Queue stores immutable body** (S) - Retry reuses the same serialized body rather than rebuilding.
- [ ] **Diagnostics for retries** (S) - Track `transport.attempt` locally or in optional transport metadata (without mutating immutable parts).

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Idempotency

- **TC-001**: Simulate retry; verify `payload_id` unchanged and header matches.
- **TC-002**: Verify two distinct payloads have distinct `payload_id` values.
- **TC-003**: Backend receives same `payload_id` twice; verify backend dedupe behavior is compatible with contract.

### Additional Coverage (Audit)

- **TC-EX-001**: US-4: Idempotency + payload_id stability across retries works in default configuration without errors.
- **TC-EX-002**: US-4: Idempotency + payload_id stability across retries works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-4: Idempotency + payload_id stability across retries produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-4: Idempotency + payload_id stability across retries throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-4: Idempotency + payload_id stability across retries stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-4: Idempotency + payload_id stability across retries (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-4: Idempotency + payload_id stability across retries degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-4: Idempotency + payload_id stability across retries degraded-mode reason codes are stable and documented.
- **TC-EX-062**: US-4: Idempotency + payload_id stability across retries degraded-mode reason codes are stable and documented.
- **TC-EX-063**: US-4: Idempotency + payload_id stability across retries degraded-mode reason codes are stable and documented.
- **TC-EX-064**: US-4: Idempotency + payload_id stability across retries degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- The schema’s idempotency rule is foundational: it enables safe retries and simplifies backend ingestion.
