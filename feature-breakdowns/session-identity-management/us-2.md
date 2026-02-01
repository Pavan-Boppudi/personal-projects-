# US-2: Device ID lifecycle and persistence

**Feature**: Session & Identity Management
**Size**: M
**Phase**: MVP
**Dependencies**: US-1

## Description

As a developer, I want a best-effort persistent `device_id` that remains stable across sessions when storage is available, and degrades to an in-memory identifier when storage is blocked.

## Acceptance Criteria

- [ ] On first init, generate UUIDv4 device id when not found in storage
- [ ] Prefer localStorage key `kbio_device_id` when available
- [ ] Fall back to IndexedDB (async) when localStorage missing/unavailable
- [ ] If all persistence is blocked, use an in-memory device id and report capability reasons
- [ ] Never triggers permission prompts and never blocks page interactivity

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Implement `DeviceIdStore` read strategy (M)
  - Try/catch localStorage read
  - If missing, async read from IndexedDB
  - If still missing, generate and persist best-effort

- [ ] Implement best-effort persistence writes (S)
  - localStorage write (try/catch)
  - IndexedDB write (async, time-bounded)
  - Record capability reasons (`blocked`, `threw`, `unavailable`)

- [ ] Add UUID generation strategy (S)
  - Prefer `crypto.randomUUID` or `crypto.getRandomValues` when available
  - Fallback to internal UUIDv4 generator and record diagnostic reason code

- [ ] Add configurable storage key (S)
  - Allow `identity.device_id_storage_key` override (default `kbio_device_id`)
  - Namespace key by app_id if available to avoid collisions

- [ ] Add degraded-mode behavior (S)
  - If storage blocked, keep in-memory device id for page lifetime
  - Attach diagnostics: `capabilities.storage.*.reason`

- [ ] Add stability guardrails (S)
  - Ensure device id is generated once per init
  - Ensure `IdentityManager` does not rotate device id mid-session unless explicitly reset policy requires it

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.
- [ ] **Cross-browser validation** (S) - Verify behavior on Chrome/Firefox/Safari and record known quirks.
- [ ] **SSR/Node-safe guards** (S) - Avoid browser globals at import-time; feature-detect storage/crypto.

## Test Cases

### Happy Path

- **TC-001**: First init generates UUIDv4 device id and persists to localStorage
- **TC-002**: Second init reads same device id from localStorage
- **TC-003**: localStorage missing but IndexedDB available => device id persisted and stable across reload

### Error Cases

- **TC-010**: localStorage read throws => falls back to IndexedDB and records reason `threw`
- **TC-011**: IndexedDB open fails => generates in-memory device id and records reason `unavailable`
- **TC-012**: localStorage write throws => continues with in-memory device id and records reason `blocked|threw`

### Edge Cases

- **TC-020**: localStorage available but quota exceeded on write => still returns device id and records reason
- **TC-021**: IndexedDB transaction times out => still returns device id; does not hang init
- **TC-022**: Multiple concurrent reads during init return the same resolved device id (no races)
- **TC-023**: `crypto` APIs missing => fallback UUID generation used; reason recorded
- **TC-024**: storage key override persists device id under custom key

### Performance Tests

- **TC-030**: Device id resolution completes without blocking the main thread
- **TC-031**: IndexedDB read/write is awaited only during init (not on every payload build)

### Privacy/Security Tests

- **TC-040**: No third-party calls made to derive device id
- **TC-041**: Device id storage does not include user hashes (separation of concerns)

### Cross-Browser Tests

- **TC-050**: Safari private mode where localStorage exists but throws => degraded mode works
- **TC-051**: IndexedDB unavailable => still generates and attaches device id

### Additional Coverage (Audit)

- **TC-EX-001**: US-2: Device ID lifecycle and persistence works in default configuration without errors.
- **TC-EX-002**: US-2: Device ID lifecycle and persistence works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-2: Device ID lifecycle and persistence produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-2: Device ID lifecycle and persistence throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Prefer “best-effort stable” semantics: do not fail init if persistence fails; instead report degradation via capabilities/diagnostics.
