# US-3: Caching, TTL, and in-flight request dedupe

**Feature**: Continuous Risk Scoring API (Client)
**Size**: M
**Phase**: MVP
**Dependencies**: US-1

## Description

As a developer, I want repeated assessment calls to be fast and safe, so the SDK caches a recent assessment for a short TTL and dedupes concurrent in-flight requests.

## Acceptance Criteria

- [ ] `cacheTtlMs` option returns cached assessment when fresh (default 2000ms)
- [ ] Concurrent calls with identical options share the same in-flight Promise
- [ ] Cache is keyed safely (identity + action + consent state) to avoid mixing contexts
- [ ] Cache can be bypassed (cacheTtlMs=0)

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Implement `AssessmentCache` (M)
  - Store last assessment with `expires_at` and computed expiry
  - In-flight map for dedupe by request key

- [ ] Define request key strategy (S)
  - Include: session_id, device_id, action name/id, consent state, forceFlush flag
  - Ensure key contains no secrets and is not logged by default

- [ ] Add cache invalidation rules (S)
  - Invalidate cache on `kbio.reset()`
  - Invalidate cache when consent changes (unknown→granted/denied)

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

- **TC-001**: Second call within TTL returns cached assessment without network request
- **TC-002**: cacheTtlMs=0 disables caching
- **TC-003**: Two concurrent calls dedupe to one network request

### Error Cases

- **TC-010**: Cached assessment expired => new network call performed
- **TC-011**: In-flight request fails => in-flight entry cleared and next call retries

### Edge Cases

- **TC-020**: Different actions do not share cache entries
- **TC-021**: Session reset invalidates cache immediately
- **TC-022**: Consent state change invalidates cache

### Performance Tests

- **TC-030**: Dedupe map does not grow unbounded (entries cleared on resolve/reject)

### Security Tests

- **TC-040**: Cache keys never include api_key or raw user identifiers

### Additional Coverage (Audit)

- **TC-EX-001**: US-3: Caching, TTL, and in-flight request dedupe works in default configuration without errors.
- **TC-EX-002**: US-3: Caching, TTL, and in-flight request dedupe works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-3: Caching, TTL, and in-flight request dedupe produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-3: Caching, TTL, and in-flight request dedupe throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-3: Caching, TTL, and in-flight request dedupe stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-3: Caching, TTL, and in-flight request dedupe (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Keep caching conservative (short TTL) to avoid stale decisions; customer can tune TTL via options.
