# US-4: Structured debug logging

**Feature**: SDK Observability and Diagnostics
**Size**: S
**Phase**: MVP
**Dependencies**: US-1

## Description

As a frontend developer, I want structured, privacy-safe debug logging so I can troubleshoot integration issues (suppression, missing capabilities, transport failures) quickly without exposing sensitive data or relying on raw payload dumps.

## Acceptance Criteria

- [ ] Debug logs are disabled by default and enabled only when `config.diagnostics.debug=true`.
- [ ] Logs use stable tags and structured fields (e.g., `[kbio] transport.send_failed code=... payload_id=...`).
- [ ] Logs never include:
  - `api_key` / Authorization headers
  - raw telemetry tuples or payload JSON by default
  - typed input content, DOM text, selectors
- [ ] Optional `debugPayloads=true` is guarded:
  - requires explicit opt-in
  - payload output is sanitized (redactions + truncation + denylist)
- [ ] Logging never throws or blocks the app; logger failures are swallowed and counted.

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Logger Design

- [ ] **Define log levels** (S) - `debug|info|warn|error` with config threshold.
- [ ] **Stable prefix/tagging** (XS) - `[kbio]` plus module name `transport|privacy|keyboard|mouse|device|network`.
- [ ] **Structured field formatter** (S) - Key=value pairs; bounded length; stable ordering.

### Privacy Guardrails

- [ ] **Sanitize messages** (M) - Remove api keys, headers, URLs with query strings, and any raw objects.
- [ ] **Truncate large values** (S) - Max length per field; include `...` marker.
- [ ] **Denylist patterns** (S) - `event.key`, `event.code`, `clipboard`, `innerText`, etc., must never appear.

### Optional Debug Payloads (Explicit + Sanitized)

- [ ] **Add `debugPayloads` flag** (S) - Off by default; only honored when debug is enabled.
- [ ] **Sanitize payload view** (M) - Remove/replace high-volume arrays; redact identity/user fields; output summary only (counts + ids).
- [ ] **Budget logging** (S) - Rate limit payload logs; never log per keystroke; log only on flush events.

### Robustness

- [ ] **Safe console calls** (S) - Wrap `console.*` in try/catch; record `diagnostics.logger_errors` counter.

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Defaults

- **TC-001**: debug disabled; verify no `[kbio]` logs emitted during normal operation.
- **TC-002**: debug enabled; verify logs emitted for key lifecycle events (init, suppression, send, retry).

### Privacy

- **TC-010**: Transport error includes Authorization; verify logs redact it.
- **TC-011**: Ensure no payload body is logged by default, even on errors.
- **TC-012**: Ensure no DOM text/selectors or typed input content appear in logs.

### Debug Payloads

- **TC-020**: debugPayloads enabled; verify only sanitized summaries are logged (ids + counts), not raw tuples.
- **TC-021**: Very large payload; verify logs are truncated and rate-limited.

### Robustness

- **TC-030**: console methods throw (mock); verify SDK continues and `logger_errors` counter increments.

### Additional Coverage (Audit)

- **TC-EX-001**: US-4: Structured debug logging works in default configuration without errors.
- **TC-EX-002**: US-4: Structured debug logging works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-4: Structured debug logging produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-4: Structured debug logging throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-4: Structured debug logging stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-4: Structured debug logging (no DOM text, no clipboard, no secrets).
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

- Logging is for developers; the safe default is “no payloads”. When in doubt, log ids and counters, not data.
