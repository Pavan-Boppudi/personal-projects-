# US-2: Prohibited-data enforcement and URL normalization

**Feature**: SDK Data Collection Hardening (Unbreakable Mode)
**Size**: L
**Phase**: MVP
**Dependencies**: Privacy + Payload schema

## Description

As a privacy officer, I want hard guarantees that prohibited data (keystroke contents, DOM text, input values, clipboard, screen/audio/video streams) is never transmitted, and URLs are normalized by default to avoid leaking PII.

## Acceptance Criteria

- [ ] Keyboard telemetry never includes key values/characters; only timing tuples and safe enums
- [ ] Mouse telemetry never includes raw coordinates in standard tier
- [ ] URL context strips query/hash by default
- [ ] SDK makes no third-party network calls (only configured endpoint)

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Add payload “prohibited data” validators (M)
  - Assert no forbidden fields in serialization step
  - Fail closed (drop payload) with diagnostic if violation detected (should never happen)

- [ ] Enforce URL normalization in context builder (S)
  - origin + pathname default
  - explicit allowlist for query keys

- [ ] Add endpoint allowlist enforcement (S)
  - Only send to configured endpoint; reject dynamic overrides without explicit opt-in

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

- **TC-001**: URL normalization strips query/hash
- **TC-002**: Keyboard tuples contain no `event.key` data

### Security/Privacy Tests

- **TC-040**: Attempt to inject raw input values into custom events is blocked by allowlist/denylist policies
- **TC-041**: Network calls are made only to configured endpoint (no IP/geo providers)

### Additional Coverage (Audit)

- **TC-EX-001**: US-2: Prohibited-data enforcement and URL normalization works in default configuration without errors.
- **TC-EX-002**: US-2: Prohibited-data enforcement and URL normalization works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-2: Prohibited-data enforcement and URL normalization produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-2: Prohibited-data enforcement and URL normalization throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-2: Prohibited-data enforcement and URL normalization stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-2: Prohibited-data enforcement and URL normalization (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-2: Prohibited-data enforcement and URL normalization degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-2: Prohibited-data enforcement and URL normalization degraded-mode reason codes are stable and documented.
- **TC-EX-062**: US-2: Prohibited-data enforcement and URL normalization degraded-mode reason codes are stable and documented.
- **TC-EX-063**: US-2: Prohibited-data enforcement and URL normalization degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Use defense-in-depth: capture-time suppression plus serialization-time validators.
