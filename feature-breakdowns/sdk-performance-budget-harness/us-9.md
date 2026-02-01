# US-9: Customer harness integration guide

**Feature**: SDK Performance Budget Harness
**Size**: M
**Phase**: V2
**Dependencies**: US-2

## Description

As a customer integration team, I want a guide and hooks to run the harness against our own staging pages so we can validate performance budgets in our real flows before production rollout.

## Acceptance Criteria

- [ ] Documentation explains how to:
  - run Playwright harness locally/CI
  - point it at a staging URL
  - configure credentials/flows safely (without storing secrets in logs)
- [ ] Provides extension points:
  - custom navigation steps
  - custom “critical action” triggers
  - custom budgets overrides (within safe limits)
- [ ] Guide includes privacy guidance (no capturing user input content) and safe test accounts usage.

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).
- [ ] Configuration is validated and invalid values are rejected/clamped deterministically.

## Technical Tasks

### Documentation

- [ ] **Write integration guide** (S) - Step-by-step: install deps, run tests, interpret reports.
- [ ] **Add examples** (S) - Example Playwright config for staging URL and basic flow.

### Hooks

- [ ] **Expose harness hooks** (M) - Provide a way to plug in custom steps without editing core harness.
- [ ] **Budget overrides** (S) - Allow customers to set budgets for their environment; keep defaults and recommended caps.

### Safety

- [ ] **Secret handling guidance** (S) - Use env vars and Playwright secrets; never print credentials.
- [ ] **Test account guidance** (S) - Encourage non-production accounts and privacy-safe pages.

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Guide Quality

- **TC-001**: Follow guide on a sample staging page; harness runs and produces report.
- **TC-002**: Hooks allow adding a custom step without changing harness core.

### Safety

- **TC-010**: Ensure guide does not instruct storing credentials in repo; uses env vars.

### Additional Coverage (Audit)

- **TC-EX-001**: US-9: Customer harness integration guide works in default configuration without errors.
- **TC-EX-002**: US-9: Customer harness integration guide works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-9: Customer harness integration guide produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-9: Customer harness integration guide throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-9: Customer harness integration guide stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-9: Customer harness integration guide (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-9: Customer harness integration guide degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-9: Customer harness integration guide degraded-mode reason codes are stable and documented.
- **TC-EX-062**: US-9: Customer harness integration guide degraded-mode reason codes are stable and documented.
- **TC-EX-063**: US-9: Customer harness integration guide degraded-mode reason codes are stable and documented.
- **TC-EX-064**: US-9: Customer harness integration guide degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Customers vary; the guide should focus on safe, repeatable steps and clear interpretation of budgets.
