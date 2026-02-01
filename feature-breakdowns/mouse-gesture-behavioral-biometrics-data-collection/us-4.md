# US-4: `telemetry.mouse` payload integration

**Feature**: Mouse/Pointer Gesture Biometrics Data Collection
**Size**: S
**Phase**: MVP
**Dependencies**: Payload schema

## Description

As an SDK maintainer, I need collected gesture tuples to be integrated into the canonical payload under `telemetry.mouse` so that downstream systems can validate and process mouse telemetry reliably, while guaranteeing no coordinates/DOM identifiers leak into the serialized wire format.

## Acceptance Criteria

- [ ] When at least one gesture tuple is available for a flush window, payload includes:
  - `telemetry.mouse.batch_id` (string)
  - `telemetry.mouse.gestures` (array of 12-field number arrays)
- [ ] When no gesture tuples exist, `telemetry.mouse` is omitted entirely.
- [ ] Optional `telemetry.mouse.batch_aggregates` is included only when enabled and non-empty.
- [ ] Payload validates against the canonical schema (`schemas/kbio-telemetry-payload.schema.json`).
- [ ] No raw coordinates, element selectors, DOM text, or event objects are serialized into the payload.
- [ ] Integration is robust: failures to serialize/validate do not crash the host app and are reported via bounded diagnostics reason codes.

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Data Plumbing

- [ ] **Define mouse batch model** (S) - `{batch_id, gestures, batch_aggregates?}` with explicit types.
- [ ] **Generate `batch_id` per flush** (S) - Prefix (e.g., `kb_m_`) + random suffix; deterministic length; no PII.
- [ ] **Integrate with flush lifecycle** (S) - Ensure mouse batch is produced when the transport flushes and is cleared on success.

### Serialization Guarantees

- [ ] **Serialize gestures as numeric tuples only** (S) - `GestureTuple` is exactly 12 numeric fields.
- [ ] **Enforce tuple length** (S) - Drop any malformed tuples and increment `integrity.dropped_counts.mouse`.
- [ ] **Clamp/validate numeric bounds** (S) - Avoid `NaN`/`Infinity`; drop tuple if invalid and record reason.

### Schema Compatibility

- [ ] **Wire to payload builder** (S) - Add `telemetry.mouse` only when non-empty.
- [ ] **Add schema conformance check (dev/test)** (S) - Validate generated payload against JSON schema in unit tests.

### Diagnostics

- [ ] **Counters** (S) - `mouse.batches_emitted`, `mouse.gestures_emitted`, `mouse.tuples_dropped_invalid`.
- [ ] **Reason codes** (S) - `invalid_tuple_length`, `non_finite_value`, `schema_validation_failed`.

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

- **TC-001**: Given one valid gesture tuple, flush produces payload with `telemetry.mouse.gestures.length=1`.
- **TC-002**: Multiple gesture tuples in a batch serialize as an array of 12-field arrays.
- **TC-003**: `batch_id` is present and stable for the batch (not regenerated per tuple).

### Empty/Omitted

- **TC-010**: No gestures captured; verify `telemetry.mouse` is absent from payload.
- **TC-011**: Aggregates enabled but no gestures; verify mouse module still omitted (no empty object).

### Schema / Validation

- **TC-020**: Payload validates against `schemas/kbio-telemetry-payload.schema.json`.
- **TC-021**: Tuple with length != 12 is dropped and increments `mouse.tuples_dropped_invalid`.
- **TC-022**: Tuple with `NaN` value is dropped and records `non_finite_value` reason code.

### Privacy / No Coordinates

- **TC-030**: Serialize a batch after heavy pointer activity; verify payload contains only numbers in tuples and does not contain keys like `x`, `y`, `clientX`, `clientY`.
- **TC-031**: Ensure no element selectors or DOM identifiers appear anywhere under `telemetry.mouse`.

### Robustness

- **TC-040**: Force serialization error (mock JSON stringify throw); verify no crash and bounded diagnostics emitted.

### Additional Coverage (Audit)

- **TC-EX-001**: US-4: `telemetry.mouse` payload integration works in default configuration without errors.
- **TC-EX-002**: US-4: `telemetry.mouse` payload integration works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-4: `telemetry.mouse` payload integration produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-4: `telemetry.mouse` payload integration throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-4: `telemetry.mouse` payload integration stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-4: `telemetry.mouse` payload integration (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Payload integration is the enforcement point that guarantees “no coordinates on the wire” even if transient coordinate math exists earlier in the pipeline.
