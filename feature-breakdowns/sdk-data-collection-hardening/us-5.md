# US-5: Consent/redaction at capture time

**Feature**: SDK Data Collection Hardening (Unbreakable Mode)
**Size**: S
**Phase**: MVP
**Dependencies**: Privacy

## Description

As a compliance officer, I need consent gating and redaction to happen at capture time so that prohibited collection never enters buffers/queues (no “collect then delete”), and opt-out actions stop collection immediately and deterministically across all collectors.

## Acceptance Criteria

- [ ] All collectors (keyboard/mouse/custom events/device/network) consult a single privacy manager before buffering.
- [ ] When consent is denied or unknown (per policy), collectors add **zero** events to buffers and payloads omit those modules.
- [ ] Redacted elements/regions and redacted routes suppress capture before buffering.
- [ ] When consent transitions from allowed → denied:
  - collectors stop immediately
  - in-memory buffers are cleared per policy
  - queued-but-unsent payloads are dropped or retained per explicit policy (default: drop)
  - optional persisted offline queue is cleared if configured to do so
- [ ] Suppression is auditable via counters and reason codes, without leaking selectors or DOM text.

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Privacy Manager Contract

- [ ] **Define `PrivacyManager` interface** (S) - `getConsentState()`, `getCollectionTier()`, `isRedactedTarget(el)`, `isRedactedRoute(path)`.
- [ ] **Implement “fast path” checks** (S) - O(1) booleans for hot paths; do DOM checks on focus/interaction boundaries where possible.

### Capture-Time Enforcement

- [ ] **Keyboard capture-time suppression** (S) - Block password fields, redacted regions, consent denied/unknown.
- [ ] **Mouse capture-time suppression** (S) - Block redacted regions; consent denied/unknown ⇒ zero capture.
- [ ] **Custom events enforcement** (S) - `kbio.track()` rejects events when consent denies and validates allowlists.

### Consent State Changes

- [ ] **Subscribe to consent updates** (S) - Hook into CMP integration or API.
- [ ] **On revoke: stop + clear** (S) - Clear in-memory collector buffers and drop queued payloads per policy.
- [ ] **On grant: resume cleanly** (S) - Reset state to avoid mixing across policy boundaries.

### Auditing & Diagnostics

- [ ] **Suppression counters** (S) - `privacy.suppression.*` (by module + reason).
- [ ] **Reason codes** (S) - `CONSENT_DENIED`, `CONSENT_UNKNOWN_POLICY_BLOCK`, `REDACTED_ELEMENT`, `REDACTED_ROUTE`, `PASSWORD_FIELD`.
- [ ] **No selector leakage** (S) - Never log selector strings; only counts and coarse reason codes.

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Capture-Time (No “Collect Then Delete”)

- **TC-001**: consent denied; generate keyboard and mouse activity; verify no buffer growth and payload omits those modules.
- **TC-002**: redacted region; verify suppression happens before buffering and counters increment.
- **TC-003**: password input focus/typing; verify zero keyboard telemetry collected.

### Consent Transitions

- **TC-010**: granted → denied mid-session; verify collectors stop immediately and buffers are cleared per policy.
- **TC-011**: denied → granted; verify capture resumes and new payloads include telemetry again.

### Queue Handling

- **TC-020**: consent revoked with queued unsent payloads; verify drop policy applied and diagnostics recorded.
- **TC-021**: persisted offline queue enabled; consent revoked; verify persisted entries cleared if configured.

### Privacy / Logging

- **TC-030**: Verify diagnostics do not contain raw selectors, DOM ids, field names, or user-entered content.

### Additional Coverage (Audit)

- **TC-EX-001**: US-5: Consent/redaction at capture time works in default configuration without errors.
- **TC-EX-002**: US-5: Consent/redaction at capture time works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-5: Consent/redaction at capture time produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-5: Consent/redaction at capture time throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-5: Consent/redaction at capture time stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-5: Consent/redaction at capture time (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Capture-time gating is the only acceptable approach for privacy: do not rely on post-hoc scrubbing.
