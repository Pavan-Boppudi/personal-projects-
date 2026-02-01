# US-9: App events module schema

**Feature**: SDK Telemetry Payload Schema (Wire Format)
**Size**: S
**Phase**: V1
**Dependencies**: Custom events

## Description

As an integrator, I need a safe, bounded schema for first-party application events under `telemetry.app` so I can attach explicit business events (e.g., `login_attempt`) without leaking PII, DOM text, or large unbounded blobs.

## Acceptance Criteria

- [ ] `telemetry.app` is optional; when present it contains `events: AppEvent[]`.
- [ ] `AppEvent` fields:
  - `name` (string, allowlisted; length bounded)
  - `ts_ms` (integer Unix ms)
  - `props` (optional object of small scalar values; bounded)
- [ ] No raw PII in `props` (no emails/usernames/addresses); SDK enforces denylist/allowlist policies.
- [ ] No DOM content or selectors; SDK does not auto-derive app events from user input.
- [ ] Hard bounds are enforced:
  - max events per payload (e.g., 25)
  - max props keys per event (e.g., 20)
  - max string length (256)
  - total byte budget for app events (configurable)

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Schema Definition

- [ ] **Define `AppEvent` type** (S) - `{name, ts_ms, props?}` in canonical schema and TS types.
- [ ] **Define props value types** (S) - Allow only `string|number|boolean|null` (no nested objects/arrays by default).

### Enforcement

- [ ] **Event name allowlist** (S) - Integrator supplies allowlist; events outside are dropped with reason.
- [ ] **Props validation** (M) - Enforce key count, string length, and type allowlist.
- [ ] **PII denylist** (S) - Reject keys like `email`, `username`, `password`, etc., and reject values matching common email patterns (heuristic; best-effort).
- [ ] **Budget enforcement** (S) - Enforce max events per payload and total byte size for app events.

### Diagnostics

- [ ] **Counters** (S) - `app.events_accepted`, `app.events_dropped`, `app.props_dropped`.
- [ ] **Reason codes** (S) - `EVENT_NOT_ALLOWLISTED`, `PROPS_TOO_LARGE`, `PROHIBITED_KEY`, `PROHIBITED_VALUE`.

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

- **TC-001**: Allowlisted event with small props is included under `telemetry.app.events`.
- **TC-002**: No props provided; verify event still valid.

### Bounds

- **TC-010**: >max events submitted; verify only first N included and rest dropped with reason.
- **TC-011**: Props with >max keys; verify enforcement and reason code.
- **TC-012**: String prop >256 chars; verify truncated/dropped per policy.

### Privacy

- **TC-020**: Props include `email`; verify rejected.
- **TC-021**: Props value looks like an email address; verify rejected (best-effort) and not serialized.
- **TC-022**: Ensure no DOM text/selector appears in app events payload.

### Additional Coverage (Audit)

- **TC-EX-001**: US-9: App events module schema works in default configuration without errors.
- **TC-EX-002**: US-9: App events module schema works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-9: App events module schema produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-9: App events module schema throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-9: App events module schema stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-9: App events module schema (no DOM text, no clipboard, no secrets).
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

- `telemetry.app` is intended for explicit first-party signals; keep it small, allowlisted, and privacy-auditable.
