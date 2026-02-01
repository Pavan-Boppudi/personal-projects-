# US-8: “Self-test” integration mode

**Feature**: SDK Observability and Diagnostics
**Size**: S
**Phase**: V1
**Dependencies**: US-1

## Description

As a frontend developer, I want an opt-in self-test mode that runs a checklist of safe integration checks (config, capabilities, transport reachability) so I can confirm installation correctness quickly in staging without collecting sensitive user data.

## Acceptance Criteria

- [ ] Self-test is opt-in (staging/debug) and never runs automatically in production.
- [ ] Self-test returns an actionable report: list of checks with pass/fail and remediation hints.
- [ ] Self-test does not require user interaction and does not prompt for permissions.
- [ ] Self-test does not capture raw telemetry streams; it only verifies that collectors can initialize and that transport config is plausible.
- [ ] Optional “ping” to endpoint (if enabled) uses a special single-event action with no sensitive payload and honors consent policy.

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### API & Report Shape

- [ ] **Add `kbio.selfTest()`** (S) - Returns `{status, checks: [{name, ok, details}]}`.
- [ ] **Define check list** (S) - app_id present, endpoint configured, schema_version set, consent state known (if required), capabilities probe works, queue writable (if used).

### Checks (Safe, No Prompts)

- [ ] **Config validation checks** (S) - Missing/invalid endpoint/app_id, invalid schema_version, invalid privacy tier.
- [ ] **Capabilities checks** (S) - Storage availability, BroadcastChannel availability, fetch availability.
- [ ] **Collector init checks** (S) - Can attach listeners (no capture required).
- [ ] **Transport “dry run”** (S) - Validate headers and endpoint formatting without sending telemetry.

### Optional Endpoint Ping (Explicit)

- [ ] **Add `self_test_ping` option** (S) - If enabled, send a minimal single-event payload with `action='self_test'` and no telemetry modules.
- [ ] **Honor consent policy** (S) - Do not ping when consent blocks all network activity per policy.

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Actionability

- **TC-001**: Missing endpoint; selfTest returns failed check with remediation.
- **TC-002**: Storage blocked; selfTest reports degraded with reason code.
- **TC-003**: All required config present; selfTest returns ok.

### Safety

- **TC-010**: Self-test does not attach any permission prompts (no motion/clipboard/camera).
- **TC-011**: Self-test does not emit raw payload dumps or sensitive strings in report.

### Additional Coverage (Audit)

- **TC-EX-001**: US-8: “Self-test” integration mode works in default configuration without errors.
- **TC-EX-002**: US-8: “Self-test” integration mode works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-8: “Self-test” integration mode produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-8: “Self-test” integration mode throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-8: “Self-test” integration mode stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-8: “Self-test” integration mode (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-8: “Self-test” integration mode degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-8: “Self-test” integration mode degraded-mode reason codes are stable and documented.
- **TC-EX-062**: US-8: “Self-test” integration mode degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Self-test should be quick, safe, and deterministic; it is an integration aid, not a data collection mode.
