# US-7: Namespacing and versioning guidance for events

**Feature**: SDK Custom Events & Extensions
**Size**: S
**Phase**: V1
**Dependencies**: US-1, US-4

## Description

As a developer, I want consistent naming conventions (and optional enforcement) for custom event names, so teams can evolve event schemas over time without collisions and without silently breaking backend mappings.

This is an extension story: the core spec requires bounded event names, not a full analytics taxonomy.

## Acceptance Criteria

- [ ] Documentation recommends a stable naming scheme (e.g., `auth.login_attempt`, `transfer.submitted`)
- [ ] Optional enforcement can require a prefix or namespace allowlist (configurable)
- [ ] Event name validation remains bounded (<=64 chars) and ASCII-recommended
- [ ] Naming rules do not weaken privacy controls (denylist + allowlist still enforced)

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Add optional naming policy config (S)
  - Example: `event_name_prefixes?: string[]` or `required_prefix?: string`

- [ ] Implement enforcement (S)
  - Reject/drop events whose names don’t comply
  - Increment `app_events.dropped_invalid_name`

- [ ] Add naming guidance docs (S)
  - Include examples of versioning via suffix/prefix: `auth.login_attempt.v2`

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

- **TC-001**: Names that match required prefix are accepted
- **TC-002**: Names that match namespace allowlist are accepted

### Error Cases

- **TC-010**: Name missing required prefix => dropped and counter increments
- **TC-011**: Name exceeds 64 chars => dropped and counter increments

### Edge Cases

- **TC-020**: Namespace enforcement + event allowlist interplay is deterministic (documented precedence)

### Security/Privacy Tests

- **TC-040**: Naming policy does not allow bypassing sensitive key denylist

### Additional Coverage (Audit)

- **TC-EX-001**: US-7: Namespacing and versioning guidance for events works in default configuration without errors.
- **TC-EX-002**: US-7: Namespacing and versioning guidance for events works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-7: Namespacing and versioning guidance for events produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-7: Namespacing and versioning guidance for events throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-7: Namespacing and versioning guidance for events stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-7: Namespacing and versioning guidance for events (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-7: Namespacing and versioning guidance for events degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-7: Namespacing and versioning guidance for events degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Keep enforcement optional; default should remain minimal and developer-friendly.
