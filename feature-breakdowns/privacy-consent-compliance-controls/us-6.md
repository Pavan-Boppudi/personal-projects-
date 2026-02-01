# US-6: Query param allowlist for URL context

**Feature**: Privacy, Consent, and Compliance Controls
**Size**: S
**Phase**: MVP
**Dependencies**: US-2

## Description

As a privacy officer, I want page URL context to strip query/hash by default and allow only explicitly allowlisted query parameters, so sensitive tokens/PII in URLs are not leaked accidentally.

## Acceptance Criteria

- [ ] Default URL normalization sends only `origin + pathname`
- [ ] When configured, only allowlisted query keys are included
- [ ] Query key allowlist is explicit and bounded; no wildcard “send all”
- [ ] Query values are truncated/bounded and encoded safely
- [ ] Order is stable and deterministic (important for hashing/audit)

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Implement URL normalization utility (S)
  - Use `URL` parsing where available; safe fallback in older envs

- [ ] Implement query allowlist filter (S)
  - Include only allowlisted keys; drop all others
  - Handle duplicate keys deterministically (first/last/all policy documented)

- [ ] Add validation for allowlist config (XS)
  - Non-empty strings, reasonable max count (e.g., <=50)

- [ ] Add diagnostics for dropped query keys (S)
  - Count dropped keys; do not log key values

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.
- [ ] **Cross-browser validation** (S) - Verify behavior on Chrome/Firefox/Safari and record known quirks.

## Test Cases

### Happy Path

- **TC-001**: URL with query/hash sends origin+pathname only by default
- **TC-002**: allowlisted query key included; non-allowlisted keys omitted
- **TC-003**: stable ordering of allowlisted keys in normalized URL

### Error Cases

- **TC-010**: invalid URL string => handled safely; URL omitted or fallback applied (documented)
- **TC-011**: allowlist contains invalid key => validation error

### Edge Cases

- **TC-020**: duplicate query keys handled deterministically
- **TC-021**: very long query value is truncated or omitted per policy
- **TC-022**: percent-encoded values preserved safely (no double decode/encode)

### Security/Privacy Tests

- **TC-040**: common token keys (e.g., `token`, `auth`, `session`) are omitted unless explicitly allowlisted (and still bounded)

### Additional Coverage (Audit)

- **TC-EX-001**: US-6: Query param allowlist for URL context works in default configuration without errors.
- **TC-EX-002**: US-6: Query param allowlist for URL context works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-6: Query param allowlist for URL context produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-6: Query param allowlist for URL context throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-6: Query param allowlist for URL context stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-6: Query param allowlist for URL context (no DOM text, no clipboard, no secrets).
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

- URL normalization must happen before any buffering/transmission to avoid accidental leakage.
