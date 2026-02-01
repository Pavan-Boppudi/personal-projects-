# US-8: Customer-defined safe transforms (optional)

**Feature**: SDK Custom Events & Extensions
**Size**: M
**Phase**: V1
**Dependencies**: US-2, US-4

## Description

As an advanced integrator, I want an optional transform hook to bucket/normalize app event props (e.g., amount → amount_bucket) before sending, so I can reduce sensitivity and improve consistency while still honoring strict privacy policies.

## Acceptance Criteria

- [ ] Transform hook is optional and disabled by default
- [ ] Transform runs on shallow props only and is time-bounded (no long tasks)
- [ ] Transform runs before allowlist filtering of keys (so it can map keys), and the output is then re-validated by denylist/email detection and length limits
- [ ] Transform cannot “force-allow” denied keys/values; denylist is applied after transform
- [ ] Transform errors are caught; event is dropped or sent untransformed per documented policy (fail-secure)

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Define transform hook type (S)
  - Example: `(name: string, props: Record<string, unknown>) => { name?: string; props?: Record<string, unknown> }`

- [ ] Add hook configuration (S)
  - Config location and enable flag; document as advanced/unsafe-by-misuse unless carefully designed

- [ ] Implement safe execution wrapper (M)
  - try/catch wrapper
  - time budget (e.g., 2ms) with fallback behavior
  - output normalization to shallow primitives only

- [ ] Re-run validations on transformed output (S)
  - denylist keys/values
  - allowlist filter
  - length caps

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

- **TC-001**: Transform buckets a numeric value into `amount_bucket`
- **TC-002**: Transform renames a key and allowlist filtering keeps it

### Error Cases

- **TC-010**: Transform throws => handled; event dropped and counter increments
- **TC-011**: Transform outputs nested object => nested portion dropped; event remains valid
- **TC-012**: Transform outputs denylisted key => event dropped (denylist wins)

### Edge Cases

- **TC-020**: Transform runs within time budget under high call volume
- **TC-021**: Transform attempts to inject long string (>256 chars) => value dropped or event dropped per policy

### Security/Privacy Tests

- **TC-040**: Transform cannot reintroduce email-like values without being caught by validators

### Additional Coverage (Audit)

- **TC-EX-001**: US-8: Customer-defined safe transforms (optional) works in default configuration without errors.
- **TC-EX-002**: US-8: Customer-defined safe transforms (optional) works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-8: Customer-defined safe transforms (optional) produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-8: Customer-defined safe transforms (optional) throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-8: Customer-defined safe transforms (optional) stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-8: Customer-defined safe transforms (optional) (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- If you implement transforms, treat them like security-critical code: they run on customer-provided data paths.
