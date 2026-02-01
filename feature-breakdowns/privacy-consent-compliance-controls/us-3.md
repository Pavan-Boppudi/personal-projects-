# US-3: Opt-out / opt-in / reset semantics

**Feature**: Privacy, Consent, and Compliance Controls
**Size**: M
**Phase**: MVP
**Dependencies**: US-1, US-2, Transport

## Description

As a frontend developer, I want `optOut()` to immediately stop collection and clear local state (where feasible), so user controls and account settings can reliably disable kbio without breaking the host app.

## Acceptance Criteria

- [ ] `kbio.optOut(reason?)` transitions consent to denied and stops collectors immediately
- [ ] `optOut` clears queued payloads and buffered telemetry per policy
- [ ] `kbio.optIn(source?)` transitions consent to granted (where allowed by mode) and collection resumes
- [ ] `kbio.reset()` resets local state back to consent `unknown` and clears identifiers per policy
- [ ] All operations are fail-secure and do not throw uncaught errors

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Implement `optOut()` flow (M)
  - Set consent denied
  - Stop collectors
  - Clear transport queue store (memory/IndexedDB) best-effort
  - Clear identity user hashes; optionally clear device id per policy

- [ ] Implement `optIn()` flow (S)
  - Validate allowed by consent_mode
  - Start collectors based on config + capabilities

- [ ] Implement `reset()` with privacy semantics (M)
  - Clear buffers and queue
  - Reset consent to unknown
  - Reset session identity; device id clearing configurable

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

- **TC-001**: optOut stops collectors immediately and prevents new buffering
- **TC-002**: optOut clears queued payloads (memory store)
- **TC-003**: optOut clears queued payloads (IndexedDB store) best-effort
- **TC-004**: optIn resumes collection when consent_mode allows
- **TC-005**: reset returns consent to unknown and clears buffers

### Error Cases

- **TC-010**: Queue clear throws => SDK continues; diagnostics records sanitized error
- **TC-011**: optIn called in consent_mode='required' without explicit grant path => returns clear error

### Edge Cases

- **TC-020**: optOut called multiple times is idempotent
- **TC-021**: optOut during in-flight send cancels/rejects safely without leaking partial payload
- **TC-022**: reset during multi-tab scenario only affects current tab’s collectors; shared queue clearing respects coordination policy

### Performance Tests

- **TC-030**: optOut completes quickly and does not create long tasks; heavy clears are async

### Security/Privacy Tests

- **TC-040**: After optOut, SDK does not send any payloads (including queued) until optIn
- **TC-041**: optOut does not leak reason string into wire payload unless explicitly included in audit metadata policy

### Additional Coverage (Audit)

- **TC-EX-001**: US-3: Opt-out / opt-in / reset semantics works in default configuration without errors.
- **TC-EX-002**: US-3: Opt-out / opt-in / reset semantics works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-3: Opt-out / opt-in / reset semantics produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-3: Opt-out / opt-in / reset semantics throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-3: Opt-out / opt-in / reset semantics stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Prefer best-effort async clearing; never block unload or page interactivity.
