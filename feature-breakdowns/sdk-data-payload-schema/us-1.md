# US-1: Build payload envelope with required blocks

**Feature**: SDK Telemetry Payload Schema (Wire Format)
**Size**: M
**Phase**: MVP
**Dependencies**: Identity + Privacy + Capabilities

## Description

As an SDK maintainer, I want a consistent payload envelope that always includes required top-level blocks, so the backend can parse and score reliably even when modules are degraded.

## Acceptance Criteria

- [ ] Required top-level fields exist: schema_version, payload_id, app_id, sdk, created_at, mode, identity, context, privacy, capabilities, telemetry
- [ ] Optional fields are present only when relevant (action fields for single_event, transport metadata, diagnostics, integrity)
- [ ] Payloads are immutable once built (retries resend same payload_id and body)

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).
- [ ] Configuration is validated and invalid values are rejected/clamped deterministically.

## Technical Tasks

- [ ] Define envelope construction pipeline (S)
  - Create payload_id (UUID)
  - created_at in ISO UTC
  - collection window calculation

- [ ] Integrate identity/privacy/capabilities providers (M)
  - Attach blocks as snapshots
  - Ensure blocks are privacy-safe

- [ ] Integrate module payload attachments (S)
  - keyboard/mouse/device/network/app events (when present)
  - Omit absent modules cleanly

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

- **TC-001**: Continuous-mode payload includes required blocks
- **TC-002**: Single-event payload includes action fields and required blocks
- **TC-003**: Missing module data results in telemetry omitting that module (not errors)

### Edge Cases

- **TC-020**: Payload built while some capabilities blocked includes capabilities reasons and missing_signals where applicable

### Security/Privacy Tests

- **TC-040**: Payload never includes api_key
- **TC-041**: Payload never includes raw key values/DOM content

### Additional Coverage (Audit)

- **TC-EX-001**: US-1: Build payload envelope with required blocks works in default configuration without errors.
- **TC-EX-002**: US-1: Build payload envelope with required blocks works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-1: Build payload envelope with required blocks produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-1: Build payload envelope with required blocks throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-1: Build payload envelope with required blocks stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-1: Build payload envelope with required blocks (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-1: Build payload envelope with required blocks degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-1: Build payload envelope with required blocks degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Treat the envelope as the stable “contract”; module schemas can evolve within it under versioning.
