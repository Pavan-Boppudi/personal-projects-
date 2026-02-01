# US-1: Consent model + set/get consent APIs

**Feature**: Privacy, Consent, and Compliance Controls
**Size**: L
**Phase**: MVP
**Dependencies**: None

## Description

As a frontend developer and compliance officer, I want a clear consent model (`required|optional|disabled`) and simple APIs (`setConsent`, `getConsent`, `optIn`) so the SDK never collects in opt-in regimes until allowed, and integrators can connect their CMP quickly.

## Acceptance Criteria

- [ ] SDK starts in consent state `unknown`
- [ ] In `consent_mode='required'`, no collection occurs until consent granted
- [ ] `kbio.setConsent({ fraudPrevention: boolean }, source?)` transitions to granted/denied deterministically
- [ ] `kbio.getConsent()` returns state, updatedAt, and source (when set)
- [ ] Consent changes propagate to collectors immediately (start/stop)
- [ ] Consent state is reflected in payload `privacy.consent_state` and audit metadata

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Define consent types and state machine (S)
  - States: unknown/granted/denied
  - Mode rules: required/optional/disabled
  - Scope: `fraudPrevention` boolean (future-proof categories optional)

- [ ] Implement `PrivacyManager` consent core (M)
  - Store consent state + timestamps + source
  - Provide `setConsent`, `getConsent`, `optIn` (alias for set true)
  - Emit `consent_changed` events to subscribers

- [ ] Integrate consent gating with collectors (M)
  - Collectors register and are started/stopped based on consent
  - Ensure “stop” drains listeners and halts buffering

- [ ] Add consent persistence policy (S)
  - Best-effort persistence only if configured (default: in-memory)
  - Never read cookies/JWTs/DOM to infer consent

- [ ] Add wire audit fields (S)
  - `privacy.consent_state`, `privacy.consent_source`, `privacy.consent_updated_at`

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Happy Path

- **TC-001**: `consent_mode='required'` + setConsent(granted) enables collectors
- **TC-002**: `consent_mode='optional'` collects immediately without setConsent
- **TC-003**: `consent_mode='disabled'` bypasses consent checks (documented risk)
- **TC-004**: `getConsent()` returns updatedAt and source after setConsent

### Error Cases

- **TC-010**: Invalid consent object => validation error, no state change
- **TC-011**: setConsent called before init => either queues state (documented) or returns NOT_INITIALIZED error consistently
- **TC-012**: setConsent toggled rapidly => collectors end in correct final state without duplicated listeners

### Edge Cases

- **TC-020**: setConsent(granted) twice does not duplicate start operations
- **TC-021**: setConsent(denied) stops collection immediately (no new buffered events)
- **TC-022**: Consent state included on payloads built immediately after change (no stale audit)

### Performance Tests

- **TC-030**: Consent change propagation completes quickly (<20ms) and does not create long tasks

### Privacy/Security Tests

- **TC-040**: SDK does not attempt to infer consent from CMP cookies/localStorage unless explicitly configured
- **TC-041**: `source` value is treated as metadata and cannot inject logs/HTML

### Cross-Browser Tests

- **TC-050**: Consent gating behaves correctly when storage is blocked (no crash; in-memory state only)

### Additional Coverage (Audit)

- **TC-EX-001**: US-1: Consent model + set/get consent APIs works in default configuration without errors.
- **TC-EX-002**: US-1: Consent model + set/get consent APIs works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-1: Consent model + set/get consent APIs produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-1: Consent model + set/get consent APIs throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-1: Consent model + set/get consent APIs stays within budgets (no long tasks attributable to SDK).

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- “Unknown” must be treated conservatively when `consent_mode='required'`: collect nothing.
