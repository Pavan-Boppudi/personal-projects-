# US-4: Privacy configuration wiring (consent, tier, redaction)

**Feature**: SDK Configuration & Initialization
**Size**: M
**Phase**: MVP
**Dependencies**: US-1

## Description

As a frontend developer and privacy officer, I want to configure privacy/consent behavior via `config.privacy` at initialization, so all collectors and transmission behavior are gated correctly and safely by default.

This story is about **wiring and validation** of privacy configuration into the SDK; the detailed privacy behavior belongs to `features/privacy-consent-compliance-controls.md`.

## Acceptance Criteria

- [ ] `config.privacy.consent_mode` is passed to the PrivacyManager (default `required`)
- [ ] `config.privacy.collection_tier` is passed to the PrivacyManager (default `standard`)
- [ ] `config.privacy.respect_privacy_signals` is passed to PrivacyManager (default `true`)
- [ ] `config.privacy.redaction_selectors` and `config.privacy.route_redaction` are passed to redaction/suppression logic
- [ ] URL normalization policy is applied (strip query/hash by default) via privacy configuration
- [ ] Invalid privacy config fails validation with actionable error messages (or falls back safely where spec indicates)

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Add `privacy` block to `KbioConfig` types (XS)
  - consent_mode, collection_tier, respect_privacy_signals
  - redaction_selectors, route_redaction

- [ ] Extend `ConfigValidator` for privacy fields (S)
  - Validate enums and arrays
  - Validate `route_redaction.path_prefixes` is array of non-empty strings

- [ ] Wire privacy config into `PrivacyManager` and redaction engine (M)
  - Initialize PrivacyManager early in init sequence
  - Ensure collectors see correct gating decisions before attaching listeners

- [ ] Add privacy-safe diagnostics for privacy config (S)
  - Include consent_mode/tier/respect_privacy_signals in diagnostics snapshot (no secrets)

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

- **TC-001**: consent_mode required defaults to gated collection until granted
- **TC-002**: collection_tier defaults to standard when omitted
- **TC-003**: respect_privacy_signals defaults to true
- **TC-004**: redaction_selectors passed through and used for suppression decisions
- **TC-005**: route_redaction path prefixes suppress collection on matching routes

### Error Cases

- **TC-010**: Invalid consent_mode => validation error
- **TC-011**: Invalid collection_tier => validation error
- **TC-012**: redaction_selectors contains non-string => validation error
- **TC-013**: route_redaction.path_prefixes contains empty string => validation error

### Edge Cases

- **TC-020**: redaction_selectors contains invalid CSS selector => does not crash; logged as diagnostic warning; selector ignored (policy documented)
- **TC-021**: route_redaction prefixes overlap (e.g., `/pay` and `/payment`) => deterministic matching
- **TC-022**: Privacy config updated at runtime (updateConfig) takes effect for future events only

### Security/Privacy Tests

- **TC-040**: api_key never appears in privacy diagnostics/logs
- **TC-041**: URL normalization strips query/hash by default

### Additional Coverage (Audit)

- **TC-EX-001**: US-4: Privacy configuration wiring (consent, tier, redaction) works in default configuration without errors.
- **TC-EX-002**: US-4: Privacy configuration wiring (consent, tier, redaction) works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-4: Privacy configuration wiring (consent, tier, redaction) produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-4: Privacy configuration wiring (consent, tier, redaction) throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-4: Privacy configuration wiring (consent, tier, redaction) stays within budgets (no long tasks attributable to SDK).

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- This story must not introduce any identity scraping behavior; identity remains explicit via `kbio.identify()`.
