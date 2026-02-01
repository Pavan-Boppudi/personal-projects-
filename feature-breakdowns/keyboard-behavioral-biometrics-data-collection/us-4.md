# US-4: Track Field Focus/Blur Context

**Feature**: Keyboard Behavioral Biometrics Data Collection
**Size**: M
**Phase**: MVP
**Dependencies**: US-2

## Description

As a fraud detection system, I need privacy-safe field focus/blur context (no labels, no names, no values) so that backend ML can interpret keyboard timing in the context of anonymous form interaction (field kind, focus/blur timing, coarse counts, paste presence), while honoring suppression rules for sensitive and redacted inputs.

## Acceptance Criteria

- [ ] Field focus/blur is tracked using `focusin`/`focusout` (capture phase) without interfering with keyboard navigation.
- [ ] For each interacted field, a `FieldContext` object is produced using only privacy-safe attributes (no raw `id`, `name`, `placeholder`, `aria-label`, labels, or DOM text).
- [ ] Field collection is **suppressed** (no events, no field context) when:
  - the focused element is `input[type="password"]` (always)
  - the element is marked redacted (`data-kbio-redact="true"` or `.kbio-redact`)
  - the route/path is configured as redacted
  - consent gating is enabled and consent is unknown/denied
- [ ] Field context collection respects `privacy.collection_tier`:
  - `minimal`: no field context emitted
  - `standard`/`extended`: field context emitted (still suppressed for redacted/password)
- [ ] `FieldContext.field_id_hash` is stable within a page view and never contains raw DOM identifiers.
- [ ] `FieldContext.field_kind` is derived from element type in a coarse allowlist (`text|email|tel|number|search|other|unknown`).
- [ ] `keystroke_count_bucket` and `backspace_count_bucket` are bucketed (no exact counts).
- [ ] `paste_detected` is tracked as boolean only (paste content is never read).
- [ ] All logic is best-effort and never throws uncaught exceptions; failures emit bounded diagnostics reason codes.

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Event Wiring

- [ ] **Add `focusin` listener (capture)** (S) - Track focused element changes across inputs, textareas, and contenteditable.
- [ ] **Add `focusout` listener (capture)** (S) - Close out the active field context on blur and record `blur_ts_ms`.
- [ ] **Add `beforeinput` listener (optional)** (S) - Track `insertFromPaste`/`insertFromDrop` signals without reading data.
- [ ] **Guard against re-entrancy** (S) - Idempotent attach/detach to avoid duplicate listeners in SPA navigations.

### Suppression Evaluation (Privacy-First)

- [ ] **Implement `isRedactedElement(el)`** (S) - Checks `data-kbio-redact="true"` and `.kbio-redact` via `closest()` (only on focus, not per key).
- [ ] **Implement `isPasswordLike(el)`** (S) - True for `input[type="password"]` and `autocomplete="current-password|new-password"` hints.
- [ ] **Implement route redaction check** (S) - Compare `location.pathname` to configured redacted route patterns.
- [ ] **Integrate consent gate** (S) - Ask shared privacy/consent layer whether collection is allowed; treat unknown as denied if configured.
- [ ] **Expose `activeSuppressionReason`** (XS) - Enum string for diagnostics: `password|redacted_element|redacted_route|consent_denied|unknown`.

### Field Identity (No Raw DOM IDs)

- [ ] **Define `FieldSignature` builder** (S) - Build a stable, privacy-safe signature string from coarse properties:
  - element tag (`input|textarea|contenteditable|other`)
  - input `type` allowlisted
  - coarse geometry bucket (rounded `getBoundingClientRect()` width/height buckets)
  - index among same-kind elements (computed on focus only)
- [ ] **Hash signature to `field_id_hash`** (S) - SHA-256 then truncate to 16–24 hex chars; never store or emit the raw signature.
- [ ] **Allow explicit safe override** (S) - If integrator provides `data-kbio-field-id="..."`, hash that value instead (still never emit raw).

### FieldContext Aggregation

- [ ] **Create `FieldContextManager`** (M) - Maintains current active field and a map of `field_id_hash -> FieldContext`.
- [ ] **Record focus timestamp** (XS) - `focus_ts_ms = performance.now()` on focus.
- [ ] **Update buckets from keyboard events** (M) - On each allowed keystroke, increment internal counters and update buckets:
  - keystrokes: `0|1-5|6-20|21-50|51+`
  - backspace: `0|1-2|3-10|11+` (based on key class, not content)
- [ ] **Set `autocomplete_present`** (S) - True if attribute exists (value is not captured).
- [ ] **Set `masked_input`** (S) - True if password-like (but note: overall collection should be suppressed).
- [ ] **Ensure minimal tier behavior** (S) - No field context structures created when tier is `minimal`.

### Flush Integration

- [ ] **Expose `drainFieldContexts()`** (S) - Returns field contexts updated since last flush for inclusion by the payload builder.
- [ ] **Reset per-flush state** (S) - Decide whether to keep long-lived contexts (per-session) or per-flush snapshots; keep bounded.

### Diagnostics

- [ ] **Add suppression counters** (S) - `suppressed.password`, `suppressed.redacted_element`, `suppressed.redacted_route`, `suppressed.consent_denied`.
- [ ] **Add field tracking counters** (S) - `fields.focused`, `fields.blurred`, `fields.context_emitted`.
- [ ] **Add reason codes for failures** (S) - Hashing failure, unsupported APIs, DOM exceptions; never throw.

## Test Cases

### Happy Path

- **TC-001**: Focus a normal `input[type="text"]`, type 10 keys, blur; verify a `FieldContext` emitted with `keystroke_count_bucket=6-20`.
- **TC-002**: Focus and blur without typing; verify `keystroke_count_bucket=0` and `blur_ts_ms` populated.
- **TC-003**: Type 3 Backspace keys; verify `backspace_count_bucket=3-10`.
- **TC-004**: Interact with two different fields; verify two distinct `field_id_hash` values and two contexts.
- **TC-005**: Focus same field twice; verify stable `field_id_hash` within the same page view.

### Suppression (Privacy-First)

- **TC-010**: Focus `input[type="password"]`; verify **no** keyboard events buffered and **no** field context created; suppression reason `password`.
- **TC-011**: Focus element inside `.kbio-redact`; verify no events and no field context; suppression reason `redacted_element`.
- **TC-012**: With `redacted_routes` including `/payment`, navigate to `/payment`; verify suppression reason `redacted_route`.
- **TC-013**: Consent gating enabled with consent denied; focus a normal input and type; verify suppression reason `consent_denied`.
- **TC-014**: Consent gating enabled with consent granted; verify focus/blur tracking works normally.

### Data Minimization Tiers

- **TC-020**: `privacy.collection_tier=minimal`; focus and type; verify no field context emitted (but base keyboard events still captured if allowed by policy).
- **TC-021**: `privacy.collection_tier=standard`; verify field context emitted.
- **TC-022**: `privacy.collection_tier=extended`; verify field context emitted (same structure as standard).

### Privacy / Prohibited Data

- **TC-030**: Field has `id="email" name="email" placeholder="Email"`; verify none of these strings appear in payload or logs.
- **TC-031**: Field has associated `<label>` text; verify label text is never read/emitted.
- **TC-032**: Contenteditable region with user-entered text; verify no DOM text is read/emitted.
- **TC-033**: `data-kbio-field-id` present; verify emitted value is a hash, not the raw attribute.

### Edge Cases

- **TC-040**: Focus target is `null`/detached node during SPA rerender; verify no crash and reason code recorded.
- **TC-041**: `closest()` throws due to weird prototype overrides; verify suppression falls back safely and records a reason.
- **TC-042**: `getBoundingClientRect()` throws (rare); verify hashing falls back to a simpler signature.
- **TC-043**: Multiple rapid focus transitions (tabbing quickly); verify correct `focus_ts_ms` and `blur_ts_ms` ordering.
- **TC-044**: Iframe embedded page; verify focus tracking still works within the frame (no cross-frame access required).

### Performance

- **TC-050**: Typing at 120 WPM; verify no per-keystroke DOM queries for redaction/field metadata (only counts update).
- **TC-051**: p95 focus handler completes <5ms; p95 per-key field update completes <0.1ms on a mid-tier device.

### Security / Robustness

- **TC-060**: Prototype pollution attempt on `Element.prototype.closest`; verify safe guards prevent uncaught exceptions.
- **TC-061**: Ensure suppression counters do not leak raw paths or element identifiers in diagnostic strings.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Field context must not duplicate shared identity/context blocks; only emit `FieldContext` under `telemetry.keyboard` and rely on the shared envelope for `identity.*` and `context.*`.
- Do all DOM inspection on **focus/blur**, not on the keystroke hot path.
- Never read clipboard data; `paste_detected` is a boolean signal only.
