# US-2: Capture-time suppression and redaction rules

**Feature**: Privacy, Consent, and Compliance Controls
**Size**: L
**Phase**: MVP
**Dependencies**: US-1

## Description

As a privacy officer, I want strong default suppression so the SDK never captures sensitive data (passwords, form content, PII-like inputs) and respects customer-defined redaction selectors and route rules at capture time.

## Acceptance Criteria

- [ ] Keyboard collector records timing tuples only; never key values/characters
- [ ] Collection is suppressed inside sensitive inputs (password/email/tel/number by policy)
- [ ] Customer redaction markers (`data-kbio-redact="true"`, `.kbio-redact`) suppress capture
- [ ] Route redaction strips query/hash from URL by default; optional allowlist is explicit
- [ ] Suppression counters are recorded in `privacy.suppression` and diagnostics

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Implement `RedactionEngine` selector evaluation (M)
  - Detect redaction via attribute/class up the DOM tree
  - Provide `shouldSuppress(elementContext)` fast path

- [ ] Implement sensitive-input rules (M)
  - Denylist element types/attributes (password always; configurable email/tel/number)
  - Autocomplete heuristics allow/deny lists

- [ ] Integrate suppression into collectors at capture time (M)
  - Keyboard: skip event tuple creation when suppressed
  - Mouse: suppress within redacted regions
  - Increment suppression counters immediately

- [ ] Implement URL normalization policy (S)
  - Default: origin + pathname only
  - Optional: allowlist specific query keys (never send full query by default)

- [ ] Add audit record attachment (S)
  - `privacy.suppression.*` counters and redacted elements seen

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

- **TC-001**: Suppress capture inside `input[type=password]`
- **TC-002**: Suppress capture inside `.kbio-redact` subtree
- **TC-003**: URL normalization strips `?query` and `#hash` by default
- **TC-004**: Suppression counters increment and appear in payload audit record

### Error Cases

- **TC-010**: Selector evaluation throws (detached node) => collector continues safely and records diagnostic
- **TC-011**: Invalid redaction selector in config => ignored with debug warning; SDK continues

### Edge Cases

- **TC-020**: Nested redaction markers suppress capture even if event target is non-input element
- **TC-021**: Rapid focus changes between sensitive and non-sensitive inputs update suppression decisions correctly
- **TC-022**: Keyboard events on mobile virtual keyboard still produce timing tuples but remain suppressible

### Performance Tests

- **TC-030**: `shouldSuppress` runs in O(1) per event (no expensive DOM queries on hot path)
- **TC-031**: High-frequency pointermove with suppression enabled does not create long tasks

### Privacy/Security Tests

- **TC-040**: No DOM text, input values, clipboard data are ever serialized to payload
- **TC-041**: Route redaction prevents leaking tokens in URL query by default

### Cross-Browser Tests

- **TC-050**: Works with Shadow DOM/closed components (best-effort; default conservative suppression options documented)

### Additional Coverage (Audit)

- **TC-EX-001**: US-2: Capture-time suppression and redaction rules works in default configuration without errors.
- **TC-EX-002**: US-2: Capture-time suppression and redaction rules works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-2: Capture-time suppression and redaction rules produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-2: Capture-time suppression and redaction rules throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-2: Capture-time suppression and redaction rules stays within budgets (no long tasks attributable to SDK).

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Suppression must happen before buffering (“collect then delete” is not acceptable).
