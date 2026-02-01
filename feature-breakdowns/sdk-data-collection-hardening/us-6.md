# US-6: Unload safety

**Feature**: SDK Data Collection Hardening (Unbreakable Mode)
**Size**: S
**Phase**: MVP
**Dependencies**: Transport

## Description

As an SDK integrator, I need the SDK to flush best-effort on unload (navigation, close, pagehide) without blocking or breaking the host page, so telemetry loss is minimized while respecting strict time and safety budgets.

## Acceptance Criteria

- [ ] Unload handlers never block page shutdown (no synchronous XHR; no long work).
- [ ] On `pagehide` (preferred) and `visibilitychange` → hidden, SDK attempts a final flush:
  - `navigator.sendBeacon` when available
  - else `fetch(..., {keepalive:true})` when available
  - else records reason code and skips
- [ ] Work done on unload is bounded (small constant work; no schema validation; no heavy serialization beyond already-prepared payloads).
- [ ] Idempotency invariant holds on unload retries (same `payload_id` and body if retried later).
- [ ] Suppression/consent rules still apply: do not flush disallowed telemetry.

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Event Wiring

- [ ] **Prefer `pagehide`** (S) - Reliable on mobile/Safari; attach once, capture phase not required.
- [ ] **Fallback `visibilitychange`** (S) - When hidden, trigger best-effort flush.
- [ ] **Avoid `beforeunload` blocking** (S) - Do not prompt or delay unload.

### Delivery Methods

- [ ] **Implement sendBeacon path** (S) - Serialize pre-built queued payload(s) and send fire-and-forget.
- [ ] **Implement fetch keepalive path** (S) - Use `{keepalive:true}`; do not await response in unload handler.
- [ ] **Bound number/bytes** (S) - Limit to at most N payloads or max total bytes on unload; drop the rest with diagnostics.

### Queue Strategy

- [ ] **Prioritize newest payload** (S) - On unload, prefer sending the most recent payload window.
- [ ] **Do not build new payloads** (S) - Only send already-queued payload(s) to keep unload work bounded.

### Diagnostics

- [ ] **Counters** (S) - `unload.flush_attempted`, `unload.used_send_beacon`, `unload.used_fetch_keepalive`, `unload.skipped`.
- [ ] **Reason codes** (S) - `SEND_BEACON_UNAVAILABLE`, `KEEPALIVE_UNAVAILABLE`, `UNLOAD_BUDGET_EXCEEDED`.

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Delivery

- **TC-001**: On `pagehide`, verify sendBeacon is used when available and payload is sent without awaiting.
- **TC-002**: sendBeacon unavailable; verify fetch keepalive used when available.
- **TC-003**: Neither available; verify unload flush skipped and reason code recorded.

### Budgets

- **TC-010**: Unload handler completes under strict time budget (e.g., <10ms typical).
- **TC-011**: Large queue on unload; verify only capped amount is attempted and remainder dropped with diagnostics.

### Safety / No Crash

- **TC-020**: Exceptions thrown inside unload path (mocked); verify caught and no uncaught errors propagate.

### Privacy / Consent

- **TC-030**: Consent denied at unload; verify no payloads sent and diagnostics reflect block.

### Additional Coverage (Audit)

- **TC-EX-001**: US-6: Unload safety works in default configuration without errors.
- **TC-EX-002**: US-6: Unload safety works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-6: Unload safety produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-6: Unload safety throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-6: Unload safety stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-6: Unload safety (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-6: Unload safety degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Treat unload flush as “best-effort delivery of already-prepared payloads”, not a place to do any heavy work.
