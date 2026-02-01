# US-6: Consent/tier gating + Save-Data behavior

**Feature**: Network Telemetry Data Collection
**Size**: M
**Phase**: V1
**Dependencies**: Privacy

## Description

As a compliance officer, I want network telemetry to respect consent gating and data-minimization tiers, and to react conservatively to Save-Data, so collection remains privacy-first and performance-safe.

## Acceptance Criteria

- [ ] If consent required and not granted, collect zero network telemetry and record reason `CONSENT_DENIED`
- [ ] Tier mapping:
  - minimal: connection hints only (if available) + webrtc availability boolean
  - standard: + endpoint RTT + resource timing summary (if allowed by config/budgets)
  - extended: no additional signals defined in this feature without explicit privacy review (default off)
- [ ] If Save-Data enabled, default to minimal tier unless integrator overrides explicitly
- [ ] Consent/tier changes take effect immediately for future payloads

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Integrate `PrivacyManager.shouldCollect` gating into network collector (S)
- [ ] Implement tier-based signal inclusion (M)
  - Ensure resource timing summary omitted in minimal tier

- [ ] Implement Save-Data policy hook (S)
  - If `save_data=true`, recommend tier downgrade and/or increased send interval via controller hooks

- [ ] Implement missing signal reasons for gated fields (S)

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.
- [ ] **Cross-browser validation** (S) - Verify behavior on Chrome/Firefox/Safari and record known quirks.

## Test Cases

### Happy Path

- **TC-001**: Consent granted + standard tier => endpoint RTT and resource timing included (where supported)
- **TC-002**: Consent granted + minimal tier => only connection hints + webrtc boolean included
- **TC-003**: Save-Data enabled => tier defaults to minimal (unless explicit override)

### Error Cases

- **TC-010**: Consent required but unknown => network telemetry absent; reason CONSENT_DENIED recorded
- **TC-011**: Tier misconfigured => defaults to safe tier and emits diagnostic warning

### Edge Cases

- **TC-020**: Consent toggles granted→denied => subsequent payloads contain no network telemetry
- **TC-021**: Tier toggles standard→minimal => subsequent payloads drop resource timing summary and record DISABLED_BY_TIER as needed

### Performance Tests

- **TC-030**: Save-Data path does not introduce extra network calls

### Privacy/Security Tests

- **TC-040**: Consent denied does not “collect then delete”; capture-time gating prevents buffering

### Additional Coverage (Audit)

- **TC-EX-001**: US-6: Consent/tier gating + Save-Data behavior works in default configuration without errors.
- **TC-EX-002**: US-6: Consent/tier gating + Save-Data behavior works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-6: Consent/tier gating + Save-Data behavior produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-6: Consent/tier gating + Save-Data behavior throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-6: Consent/tier gating + Save-Data behavior stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-6: Consent/tier gating + Save-Data behavior (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Treat Save-Data as a strong hint to minimize collection and delivery pressure.
