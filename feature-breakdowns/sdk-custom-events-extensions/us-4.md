# US-4: `setEventAllowlist()` API ergonomics

**Feature**: SDK Custom Events & Extensions
**Size**: S
**Phase**: MVP
**Dependencies**: US-1

## Description

As a frontend developer, I want an ergonomic `kbio.setEventAllowlist(...)` API that configures which event names and property keys are permitted for `kbio.track()`, so I can safely attach first-party app context without risking sensitive data leakage.

## Acceptance Criteria

- [ ] `kbio.setEventAllowlist({ allowed_event_names, allowed_prop_keys })` is available after init
- [ ] `allowed_event_names` and `allowed_prop_keys` are validated as arrays of non-empty strings
- [ ] Allowlist is “allowlist-first”: when configured, disallowed prop keys are dropped deterministically
- [ ] Allowlist updates take effect for subsequent `track()` calls immediately
- [ ] Invalid allowlist config fails safely with actionable error (no crash, no partial corruption)
- [ ] Allowlist config never permits hard-denied sensitive keys (email/password/token/etc.) (see denylist story)
- [ ] Allowlist decisions are reflected in diagnostics counters (drops due to allowlist)

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Define allowlist types (XS)
  - `EventAllowlistConfig { allowed_event_names: string[]; allowed_prop_keys: string[] }`

- [ ] Add allowlist storage to AppEventPolicy (S)
  - Store normalized sets (case handling policy documented)
  - Ensure updates replace previous allowlist deterministically

- [ ] Implement validation for allowlist config (S)
  - Non-empty arrays, non-empty strings, max sizes (e.g., <=500 names/keys) to bound memory

- [ ] Wire allowlist enforcement into `track()` pipeline (M)
  - Apply allowlist filtering to props keys (drop unknown keys)
  - Optionally drop entire event if event name not in allowlist (policy documented)

- [ ] Add diagnostics counters (S)
  - `app_events.dropped_disallowed_name`
  - `app_events.dropped_disallowed_prop_key`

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

- **TC-001**: Setting allowlist enables only those event names
- **TC-002**: Setting allowlist drops disallowed prop keys but keeps allowed keys
- **TC-003**: Updating allowlist replaces previous allowlist and takes effect immediately

### Error Cases

- **TC-010**: allowed_event_names not an array => validation error
- **TC-011**: allowed_prop_keys contains empty string => validation error
- **TC-012**: allowlist too large => validation error (bounds enforced)

### Edge Cases

- **TC-020**: allowlist configured with duplicates => de-duped deterministically
- **TC-021**: allowlist configured with mixed case => normalized per policy; behavior consistent
- **TC-022**: allowlist configured before init => documented behavior (reject or buffer) is deterministic

### Security/Privacy Tests

- **TC-040**: denylisted keys are never allowed even if present in allowed_prop_keys
- **TC-041**: allowlist errors do not log props values or api_key

### Additional Coverage (Audit)

- **TC-EX-001**: US-4: `setEventAllowlist()` API ergonomics works in default configuration without errors.
- **TC-EX-002**: US-4: `setEventAllowlist()` API ergonomics works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-4: `setEventAllowlist()` API ergonomics produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-4: `setEventAllowlist()` API ergonomics throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-4: `setEventAllowlist()` API ergonomics stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-4: `setEventAllowlist()` API ergonomics (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Keep the policy simple and auditable: allowlist should filter keys, not attempt “smart” inference.
