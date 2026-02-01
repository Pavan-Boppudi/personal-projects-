# US-9: Track Keyboard State Changes

**Feature**: Keyboard Behavioral Biometrics Data Collection
**Size**: M
**Phase**: V2
**Dependencies**: US-2

## Description

As a fraud detection system, I need best-effort keyboard state snapshots (lock states, IME active, language/layout hints) so that backend ML can adjust interpretation of timing and zone signals when keyboard hardware/software state changes during a session.

## Acceptance Criteria

- [ ] When enabled (standard/extended tiers) and collection is allowed, the SDK emits `KeyboardStateSnapshot` records matching the feature spec.
- [ ] Lock states (`capsLockOn`, `numLockOn`, `scrollLockOn`) are derived from `event.getModifierState()` and/or platform APIs where available.
- [ ] IME activity is tracked via composition events (`compositionstart`/`compositionend`) and/or `KeyboardEvent.isComposing` flags.
- [ ] Layout and IME language are best-effort and may be null; SDK must never send raw layout characters from `getLayoutMap()`.
- [ ] Snapshots are emitted:
  - on detected state changes (e.g., caps lock toggled)
  - and/or at bounded intervals if configured
- [ ] No typed content, raw `event.code`, or DOM text is emitted.

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Wiring

- [ ] **Add `compositionstart`/`compositionend` listeners** (S) - Track IME active state transitions (no text).
- [ ] **Add snapshot manager** (M) - `KeyboardStateManager` that stores current state and emits snapshots when changed.

### Lock State Detection

- [ ] **Capture lock state from key events** (S) - Use `ev.getModifierState('CapsLock'|'NumLock'|'ScrollLock')` when available.
- [ ] **Update state on each key event** (S) - Compare to previous; emit snapshot when any lock changes.

### IME State & Language

- [ ] **Track IME active boolean** (S) - Toggle based on composition events and `ev.isComposing`.
- [ ] **Capture `navigator.language`** (XS) - As a coarse hint for `imeLanguage` (still may be null).
- [ ] **Avoid IME fingerprinting** (S) - No probing of installed languages; do not emit locale lists.

### Keyboard Layout Label (Best-Effort)

- [ ] **Attempt `navigator.keyboard.getLayoutMap()`** (M) - If available, derive a coarse layout label (QWERTY/AZERTY/QWERTZ/UNKNOWN) without sending characters.
- [ ] **Derive label locally** (M) - Compare a small fixed set of code positions to expected patterns, then discard intermediate characters immediately.
- [ ] **Fallback to null** (XS) - If API unsupported or errors occur.

### Repeat Rate/Delay (Likely Null on Web)

- [ ] **Set `keyboardRepeatDelay`/`keyboardRepeatRate` to null** (XS) - Document web limitation; do not guess.

### Flush Integration & Bounds

- [ ] **Batch snapshots** (S) - Append snapshots to the current payload batch.
- [ ] **Cap snapshots per batch** (S) - Evict oldest or stop emitting after a limit; record diagnostics.

### Diagnostics

- [ ] **Counters** (S) - `keyboard_state.snapshots_emitted`, `keyboard_state.layout_unsupported`, `keyboard_state.ime_transitions`.
- [ ] **Reason codes** (S) - `layout_map_error`, `modifier_state_unsupported`, `tier_disabled`.

## Test Cases

### Happy Path

- **TC-001**: Toggle Caps Lock during typing; verify snapshot emitted with `capsLockOn=true`.
- **TC-002**: Toggle Caps Lock off; verify snapshot emitted with `capsLockOn=false`.
- **TC-003**: Start IME composition; verify snapshot emitted with `imeActive=true`.
- **TC-004**: End composition; verify snapshot emitted with `imeActive=false`.

### Tiering / Suppression

- **TC-010**: `privacy.collection_tier=minimal`; verify no keyboard state snapshots emitted.
- **TC-011**: Consent denied or field suppressed; verify no snapshots emitted.

### Layout Detection

- **TC-020**: Chromium with `getLayoutMap()` available; verify `keyboardLayout` is one of the coarse labels.
- **TC-021**: Browser without `getLayoutMap()`; verify `keyboardLayout=null` and diagnostics `layout_unsupported` incremented.

### Edge Cases

- **TC-030**: `getModifierState` missing or throws; verify graceful fallback and reason code.
- **TC-031**: Very frequent lock state reads; verify it does not add noticeable overhead to key handler.
- **TC-032**: Snapshot cap reached; verify emission stops or evicts deterministically and diagnostics recorded.

### Privacy / Security

- **TC-040**: Verify no raw layout characters are present in payload/logs.
- **TC-041**: Verify no raw `event.code` values are emitted.

### Additional Coverage (Audit)

- **TC-EX-001**: US-9: Track Keyboard State Changes works in default configuration without errors.
- **TC-EX-002**: US-9: Track Keyboard State Changes works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-9: Track Keyboard State Changes produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-9: Track Keyboard State Changes throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-9: Track Keyboard State Changes stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Layout labeling is best-effort and must be designed to avoid emitting per-user unique layouts; keep to a tiny coarse label set.
