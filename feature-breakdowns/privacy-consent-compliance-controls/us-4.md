# US-4: Data minimization tiers mapping

**Feature**: Privacy, Consent, and Compliance Controls
**Size**: M
**Phase**: MVP
**Dependencies**: US-1

## Description

As a compliance officer, I want every collector to map its signals into data-minimization tiers (`minimal | standard | extended`) and to enforce the tier at capture-time, so collection can match legal requirements and customer policy without relying on “best effort” redaction.

## Acceptance Criteria

- [ ] `privacy.collection_tier` controls what each module collects and serializes
- [ ] Tier mapping is documented and implemented per module:
  - `minimal`: lowest-risk signals only
  - `standard`: default PRD-aligned set
  - `extended`: opt-in only; requires explicit config and guardrails (US-12)
- [ ] Tier is enforced at capture-time (do not buffer disallowed signals)
- [ ] Tier is recorded in the per-payload privacy audit record
- [ ] Tier changes via runtime config update take effect for future events only and are auditable
- [ ] Degradation actions (controller) can downgrade tier to minimal and record reason codes

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Define per-module tier maps (S)
  - Keyboard: minimal=timing+zone only; standard=+safe field context/flags; extended=+mobile sensor snapshots (permissionless only)
  - Mouse: minimal=gesture tuples only; standard=+batch aggregates; extended=guarded (no raw coords)
  - Device/network: map signals by entropy/privacy review outcomes
  - App events: standard only when allowlist configured; minimal may disable app events by default

- [ ] Add tier gating helpers in PrivacyManager (S)
  - `isTierAtLeast('standard')` and `shouldCollectSignal({ module, signal, tier })`

- [ ] Enforce tier gating in each collector (M)
  - Skip capture for disallowed tier signals
  - Increment `missing_signals`/dropped counters with `DISABLED_BY_TIER`

- [ ] Ensure payload builder omits tier-disallowed fields (S)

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

- **TC-001**: minimal tier excludes standard-only keyboard context fields
- **TC-002**: standard tier includes standard-only fields while still excluding extended-only fields
- **TC-003**: extended tier is not active unless explicitly enabled (US-12)

### Error Cases

- **TC-010**: invalid tier value rejected by config validation

### Edge Cases

- **TC-020**: runtime update standard→minimal stops buffering standard-only fields immediately
- **TC-021**: controller tier downgrade records a diagnostic counter and audit reflects minimal tier
- **TC-022**: tier gating does not “collect then delete”; buffers remain clean

### Performance Tests

- **TC-030**: tier checks add negligible overhead on hot paths

### Privacy/Security Tests

- **TC-040**: extended-only signals never appear on the wire unless explicitly enabled

### Additional Coverage (Audit)

- **TC-EX-001**: US-4: Data minimization tiers mapping works in default configuration without errors.
- **TC-EX-002**: US-4: Data minimization tiers mapping works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-4: Data minimization tiers mapping produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-4: Data minimization tiers mapping throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-4: Data minimization tiers mapping stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-4: Data minimization tiers mapping (no DOM text, no clipboard, no secrets).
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

- Tier mapping must be treated as part of the privacy contract; backend interpretation depends on it.
