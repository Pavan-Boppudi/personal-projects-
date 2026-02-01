# US-5: Wire integrity counters for drops/skips

**Feature**: SDK Adaptive Sampling & Backpressure Controller
**Size**: S
**Phase**: MVP
**Dependencies**: Payload schema

## Description

As a backend scoring system, I need explicit “honesty metadata” on the wire so that when the controller drops events, reduces sampling, or skips probes, the backend can interpret gaps correctly instead of assuming perfect collection.

## Acceptance Criteria

- [ ] `integrity.dropped_counts` is populated consistently for any drops due to caps/backpressure (per module).
- [ ] Probe skips/timeouts are surfaced via `missing_signals` with stable reason codes (`TIMEOUT`, `DISABLED_BY_TIER`, `DISABLED_BY_PRESSURE`).
- [ ] Tier downgrades are visible via diagnostics counters and the current `privacy.collection_tier` snapshot.
- [ ] Counter semantics are stable across releases (no renames without schema version bump).

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Standardize Counter Sources

- [ ] **Define dropped counters interface** (S) - Controller/collectors expose dropped counts by module.
- [ ] **Define missing_signals interface** (S) - Probe wrappers emit `{name, reason}` entries.

### Payload Integration

- [ ] **Attach dropped_counts** (S) - Ensure payload builder includes `integrity.dropped_counts` when non-zero.
- [ ] **Attach missing_signals** (S) - Ensure device/network modules include missing signals list.
- [ ] **Attach controller counters (optional)** (S) - Diagnostics counters: evaluations, tier_downgrades, pacing changes.

### Reason Code Hygiene

- [ ] **Use stable reason code enums** (S) - Align with hardening spec (`UNAVAILABLE_OR_BLOCKED`, `THREW`, `TIMEOUT`, `DISABLED_BY_TIER`, `DISABLED_BY_CONFIG`, `CONSENT_DENIED`, `DISABLED_BY_PRESSURE`).

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Dropped Counts

- **TC-001**: Force mouse buffer overflow; verify `integrity.dropped_counts.mouse` increments.
- **TC-002**: Force keyboard cap overflow; verify `integrity.dropped_counts.keyboard` increments.

### Missing Signals

- **TC-010**: Force probe timeout; verify `missing_signals` contains `{name, reason: TIMEOUT}`.
- **TC-011**: Tier downgrade to minimal; verify extended probes are marked `DISABLED_BY_TIER`.

### Stability

- **TC-020**: Ensure reason codes and counter keys match the schema and are stable across builds.

### Additional Coverage (Audit)

- **TC-EX-001**: US-5: Wire integrity counters for drops/skips works in default configuration without errors.
- **TC-EX-002**: US-5: Wire integrity counters for drops/skips works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-5: Wire integrity counters for drops/skips produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-5: Wire integrity counters for drops/skips throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-5: Wire integrity counters for drops/skips stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-5: Wire integrity counters for drops/skips (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-5: Wire integrity counters for drops/skips degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-5: Wire integrity counters for drops/skips degraded-mode reason codes are stable and documented.
- **TC-EX-062**: US-5: Wire integrity counters for drops/skips degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Backend interpretation depends on these signals; treat them as part of the core wire contract.
