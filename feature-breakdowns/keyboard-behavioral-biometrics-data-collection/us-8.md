# US-8: Detect and Track Paste Events

**Feature**: Keyboard Behavioral Biometrics Data Collection
**Size**: S
**Phase**: V1
**Dependencies**: US-4

## Description

As a fraud detection system, I need to detect paste interactions (without reading clipboard content) so that backend ML can treat pasted input as a distinct behavioral signal, while remaining fully privacy-safe and respecting suppression/consent gating.

## Acceptance Criteria

- [ ] Paste detection uses events such as `paste`, `beforeinput` (`inputType=insertFromPaste`), and/or `input` signals.
- [ ] Clipboard contents are never read (no `clipboardData.getData()`).
- [ ] Paste detection is suppressed for password fields and redacted regions, and blocked when consent gating disallows collection.
- [ ] Paste detection updates `FieldContext.paste_detected=true` for the active field (standard/extended tiers only).
- [ ] Optionally, a coarse paste event record is emitted (timestamp + method bucket), but never includes text length or content.
- [ ] No uncaught exceptions; degraded environments record reason codes and continue.

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Event Capture

- [ ] **Add `paste` event listener** (S) - Capture on document (capture phase) to see paste across inputs.
- [ ] **Add `beforeinput` listener** (S) - Detect `inputType=insertFromPaste` (covers some mobile/IME paths).
- [ ] **Track last paste timestamp** (XS) - `performance.now()` for coarse ordering.

### FieldContext Integration

- [ ] **Require FieldContextManager** (S) - Only update `paste_detected` when field context is enabled and a field is active.
- [ ] **Set `paste_detected=true`** (XS) - Flip boolean and keep it true for the duration of the field context.
- [ ] **Optional method bucketing** (S) - Heuristic:
  - `keyboard_shortcut` if Ctrl/Cmd+V observed shortly before paste
  - `context_menu_or_other` otherwise
  (Never read clipboard.)

### Suppression / Consent

- [ ] **Apply suppression checks** (S) - Ignore paste events when active field is suppressed (password/redacted/consent denied).
- [ ] **Add diagnostics counters** (S) - `paste.detected`, `paste.suppressed.*`.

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

- **TC-001**: Focus text input, paste via Ctrl/Cmd+V; verify `paste_detected=true` in that field context.
- **TC-002**: Paste via context menu; verify `paste_detected=true`.
- **TC-003**: Paste into one field, then type; verify both paste boolean and keystroke buckets update.

### Suppression / Consent

- **TC-010**: Paste into password field; verify paste is ignored and no telemetry is recorded.
- **TC-011**: Paste into `.kbio-redact` region; verify ignored and suppression counter increments.
- **TC-012**: Consent denied; paste event occurs; verify ignored.

### Tiering

- **TC-020**: `privacy.collection_tier=minimal`; paste occurs; verify no field context and no paste telemetry emitted.
- **TC-021**: `privacy.collection_tier=standard`; paste updates field context.

### Privacy / Security

- **TC-030**: Assert SDK never calls `clipboardData.getData()` (instrument/mocking).
- **TC-031**: Ensure payload contains no pasted content, no length hints, and no DOM identifiers.

### Edge Cases

- **TC-040**: Paste event target is null; verify no crash and reason code recorded.
- **TC-041**: Paste on contenteditable; verify detection works without reading text.
- **TC-042**: Rapid repeated paste events; verify idempotent `paste_detected` and bounded counters.

### Performance

- **TC-050**: Paste handler does O(1) work and does not trigger layout thrash.

### Additional Coverage (Audit)

- **TC-EX-001**: US-8: Detect and Track Paste Events works in default configuration without errors.
- **TC-EX-002**: US-8: Detect and Track Paste Events works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-8: Detect and Track Paste Events produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-8: Detect and Track Paste Events throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-8: Detect and Track Paste Events stays within budgets (no long tasks attributable to SDK).

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Paste detection is a boolean/flag signal only; never attempt to capture clipboard payload or infer content.
