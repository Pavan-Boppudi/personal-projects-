# US-2: Snake_case serialization + schema_version invariants

**Feature**: SDK Telemetry Payload Schema (Wire Format)
**Size**: M
**Phase**: MVP
**Dependencies**: US-1

## Description

As a backend engineer, I want wire payloads to be snake_case and schema_versioned, so parsing is consistent across SDK versions and languages.

## Acceptance Criteria

- [ ] Wire keys are snake_case regardless of internal TS naming
- [ ] schema_version is always present (e.g., `kbio.telemetry.v1`)
- [ ] Serialization is stable/deterministic (key ordering policy documented if needed)

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).
- [ ] Configuration is validated and invalid values are rejected/clamped deterministically.

## Technical Tasks

- [ ] Implement snake_case serializer (M)
  - Convert nested object keys
  - Preserve fixed tuple arrays as-is (do not transform)

- [ ] Add schema_version constant and enforcement (XS)

- [ ] Add deterministic serialization (optional) (S)
  - Stable key ordering for hashing/debug (only if required)

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.
- [ ] **Cross-browser validation** (S) - Verify behavior on Chrome/Firefox/Safari and record known quirks.
- [ ] **Telemetry/schema validation** (S) - Ensure output conforms to schema and stays within byte budgets.

## Test Cases

### Happy Path

- **TC-001**: camelCase internal objects serialize to snake_case on wire
- **TC-002**: schema_version is present and correct

### Error Cases

- **TC-010**: Serializer receives unsupported value types => drops or errors deterministically (documented)

### Additional Coverage (Audit)

- **TC-EX-001**: US-2: Snake_case serialization + schema_version invariants works in default configuration without errors.
- **TC-EX-002**: US-2: Snake_case serialization + schema_version invariants works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-2: Snake_case serialization + schema_version invariants produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-2: Snake_case serialization + schema_version invariants throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-2: Snake_case serialization + schema_version invariants stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-2: Snake_case serialization + schema_version invariants (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-2: Snake_case serialization + schema_version invariants degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-2: Snake_case serialization + schema_version invariants degraded-mode reason codes are stable and documented.
- **TC-EX-062**: US-2: Snake_case serialization + schema_version invariants degraded-mode reason codes are stable and documented.
- **TC-EX-063**: US-2: Snake_case serialization + schema_version invariants degraded-mode reason codes are stable and documented.
- **TC-EX-064**: US-2: Snake_case serialization + schema_version invariants degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Avoid transforming high-volume arrays (tuples); only transform object keys.
