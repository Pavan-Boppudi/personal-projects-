# US-1: Bundle size budget checks in CI

**Feature**: SDK Performance Budget Harness
**Size**: M
**Phase**: MVP
**Dependencies**: Build pipeline

## Description

As a product engineer, I want bundle size budgets enforced in CI, so regressions are caught immediately and customers don’t pay unexpected performance costs.

## Acceptance Criteria

- [ ] CI measures SDK bundle gzip size deterministically
- [ ] Target threshold (<100KB) is reported; hard fail threshold (>=150KB) fails CI
- [ ] Output includes actionable report (which bundle, current size, diff vs baseline)

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).
- [ ] Configuration is validated and invalid values are rejected/clamped deterministically.

## Technical Tasks

- [ ] Add build artifact selection (S)
  - Define which file(s) represent the SDK bundle
  - Ensure consistent build mode for measurement

- [ ] Implement gzip size measurement script (S)
  - Run in CI
  - Output size and thresholds

- [ ] Add baseline tracking (optional) (S)
  - Store last-known size per branch/tag
  - Report deltas

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.
- [ ] **Cross-platform determinism** (S) - Ensure size measurement is consistent across OS/tooling (pinned gzip/flags).
- [ ] **Artifact discovery safety** (S) - Validate the script finds the correct bundle(s) and fails with actionable output when ambiguous.

## Test Cases

### Happy Path

- **TC-001**: Bundle under target => CI passes and prints size
- **TC-002**: Bundle over hard threshold => CI fails with clear message

### Edge Cases

- **TC-020**: Missing bundle artifact => CI fails with actionable error
- **TC-021**: Different OS gzip differences handled (use consistent gzip tool/config)

### Additional Coverage (Audit)

- **TC-EX-001**: US-1: Bundle size budget checks in CI works in default configuration without errors.
- **TC-EX-002**: US-1: Bundle size budget checks in CI works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-1: Bundle size budget checks in CI produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-1: Bundle size budget checks in CI throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-1: Bundle size budget checks in CI stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-1: Bundle size budget checks in CI (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-1: Bundle size budget checks in CI degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-1: Bundle size budget checks in CI degraded-mode reason codes are stable and documented.
- **TC-EX-062**: US-1: Bundle size budget checks in CI degraded-mode reason codes are stable and documented.
- **TC-EX-063**: US-1: Bundle size budget checks in CI degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Use the same build output as consumers (minified production bundle).
