# US-5: Explicit `identify()` with hashed user ids only

**Feature**: Session & Identity Management
**Size**: M
**Phase**: MVP
**Dependencies**: US-1

## Description

As a frontend developer, I want to explicitly attach hashed user identifiers via `kbio.identify({ user_id_hash?, user_handle_hash? })`, so user linkage is opt-in and privacy-defensible without any DOM/JWT scraping.

## Acceptance Criteria

- [ ] `identify()` accepts only hashed identifiers (e.g., `sha256:<hex>` format)
- [ ] `identify()` can be called multiple times; latest values replace previous for subsequent payloads
- [ ] `identity.user` is omitted when not set
- [ ] SDK rejects cleartext emails/usernames by default (validation error or drop with diagnostic)
- [ ] Identity values are never logged verbatim in diagnostics/debug logs
- [ ] `identify()` rejects non-string values deterministically (no coercion)

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Define identity input types (S)
  - `{ user_id_hash?: string; user_handle_hash?: string }`

- [ ] Implement hash format validation (M)
  - Accept `sha256:<hex>` (length 64 hex) as baseline
  - Reject obviously cleartext values and email-like patterns
  - Optional config for allowed hash prefixes (default `sha256:` only)

- [ ] Store user hashes in IdentityManager (S)
  - Keep in memory; attach to payload snapshots

- [ ] Add diagnostics counters (S)
  - `identity.identify_calls`
  - `identity.identify_rejected_invalid_format`

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.
- [ ] **Cross-browser validation** (S) - Verify behavior on Chrome/Firefox/Safari and record known quirks.
- [ ] **TypeScript identity types** (XS) - Export `IdentifyInput` and runtime-validate its shape.

## Test Cases

### Happy Path

- **TC-001**: identify(user_id_hash) causes subsequent payloads to include identity.user.user_id_hash
- **TC-002**: identify called twice replaces previous hash values
- **TC-003**: identify with both hashes includes both on subsequent payloads

### Error Cases

- **TC-010**: identify called with cleartext email => rejected/dropped; diagnostics counter increments
- **TC-011**: identify called with malformed hash => rejected/dropped; no crash
- **TC-012**: identify called with non-string values => rejected/dropped; no crash

### Edge Cases

- **TC-020**: identify called before init behaves deterministically (reject or buffer per SDK policy)
- **TC-021**: identify called during in-flight send affects only subsequent payload builds (no mutation of queued payloads)

### Security/Privacy Tests

- **TC-040**: api_key never appears in identify logs/errors
- **TC-041**: user hashes are not logged verbatim in debug output

### Additional Coverage (Audit)

- **TC-EX-001**: US-5: Explicit `identify()` with hashed user ids only works in default configuration without errors.
- **TC-EX-002**: US-5: Explicit `identify()` with hashed user ids only works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-5: Explicit `identify()` with hashed user ids only produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-5: Explicit `identify()` with hashed user ids only throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-5: Explicit `identify()` with hashed user ids only stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-5: Explicit `identify()` with hashed user ids only (no DOM text, no clipboard, no secrets).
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

- Recommended practice is server-side HMAC/salted hashing; the SDK should treat values as opaque strings after validation.
