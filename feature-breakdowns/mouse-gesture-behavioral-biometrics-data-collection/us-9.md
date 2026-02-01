# US-9: Accessibility/assistive-tech friendliness

**Feature**: Mouse/Pointer Gesture Biometrics Data Collection
**Size**: M
**Phase**: V1
**Dependencies**: US-1

## Description

As an accessibility-focused integrator, I need the pointer collector to be non-invasive (no scrolling interference, no event suppression) and to treat atypical cadence as valid, so it does not degrade keyboard-only navigation, assistive tools, or overall UX.

## Acceptance Criteria

- [ ] All move/scroll listeners are passive by default and do not call `preventDefault()`.
- [ ] Collector does not block or modify default browser behaviors (scrolling, text selection, context menus).
- [ ] Collector works safely with keyboard-only navigation (no reliance on focus/hover tracking for capture).
- [ ] Atypical event patterns (very slow movement, sudden jumps, pauses) are treated as valid; no client-side labeling.
- [ ] If the environment disallows registration of certain listeners, collector disables itself without crashing.

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Listener Options & Defaults

- [ ] **Use passive listeners** (S) - `{passive:true}` for `touchmove`, `wheel` (where supported), and move handlers.
- [ ] **Never call preventDefault by default** (S) - Allow opt-in only with explicit config and documented tradeoffs.

### Interaction Safety

- [ ] **Avoid element-level listeners** (S) - Prefer document-level listeners; do not attach per-element hooks.
- [ ] **Avoid reading DOM text or selectors** (XS) - Ensure no accidental leakage.
- [ ] **Avoid selection disruption** (S) - Do not interfere with drag/selection gestures; classification should be derived from events only.

### Atypical Cadence Handling

- [ ] **Do not “sanitize” movement** (S) - Keep computations tolerant to sparse/irregular samples.
- [ ] **Clamp derived metrics** (S) - Ensure outliers (very large deltas) do not produce `NaN`/`Infinity`.

### Diagnostics

- [ ] **Counters** (S) - `mouse.listeners_attached`, `mouse.listener_attach_failed`, `mouse.passive_enabled`.
- [ ] **Reason codes** (S) - `passive_unsupported`, `listener_permission_denied`, `non_finite_metric`.

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Non-interference

- **TC-001**: Scroll a long page with capture enabled; verify scrolling remains smooth and no preventDefault is called.
- **TC-002**: Text selection drag; verify selection behavior unchanged and capture still functions.
- **TC-003**: Context menu open; verify no interference.

### Keyboard-only Navigation

- **TC-010**: Navigate with Tab/Shift+Tab only; verify no errors and no dependencies on pointer state.

### Assistive / Atypical Patterns

- **TC-020**: Very slow mouse movement (1 sample/sec); verify gestures still segment and emit or drop deterministically.
- **TC-021**: Sudden jump delta (teleport); verify derived metrics clamp and no crash.

### Robustness

- **TC-030**: Listener registration fails; verify collector disables itself and increments `mouse.listener_attach_failed`.
- **TC-031**: Passive option unsupported; verify fallback works and reason code recorded.

### Privacy

- **TC-040**: Ensure collector never reads/serializes element selectors or DOM text.

### Additional Coverage (Audit)

- **TC-EX-001**: US-9: Accessibility/assistive-tech friendliness works in default configuration without errors.
- **TC-EX-002**: US-9: Accessibility/assistive-tech friendliness works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-9: Accessibility/assistive-tech friendliness produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-9: Accessibility/assistive-tech friendliness throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-9: Accessibility/assistive-tech friendliness stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-9: Accessibility/assistive-tech friendliness (no DOM text, no clipboard, no secrets).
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

- “Accessibility friendliness” here means “non-invasive capture”: passive listeners, no behavioral changes, and tolerance for irregular event patterns.
