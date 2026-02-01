# US-7: Implement Offline Buffering with IndexedDB

**Feature**: Keyboard Behavioral Biometrics Data Collection
**Size**: M
**Phase**: V1
**Dependencies**: US-3

## Description

As a fraud detection system, I need best-effort offline persistence for keyboard telemetry batches so that temporary network loss does not cause data loss, while keeping storage bounded, respecting consent/suppression, and falling back safely when IndexedDB is unavailable (e.g., private browsing).

## Acceptance Criteria

- [ ] When offline persistence is enabled and a flush cannot be delivered, the SDK persists the batch to IndexedDB (not localStorage).
- [ ] IndexedDB usage is bounded:
  - max batches and/or max total bytes (configurable)
  - eviction policy is deterministic (oldest-first)
- [ ] Persisted data is only what would have been transmitted (already suppression/consent filtered); redacted/password input data is never written.
- [ ] On reconnect / next startup, SDK retries sending persisted batches in FIFO order.
- [ ] If IndexedDB is unavailable or errors occur, SDK falls back to in-memory retry and records reason codes (no crash).
- [ ] SDK never blocks keystroke capture on IndexedDB I/O; all persistence happens off the hot path (during flush/retry).

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

### Storage Model

- [ ] **Define IndexedDB schema** (S) - DB name/version, object store `kbio_keyboard_batches` with keyPath `id`.
- [ ] **Batch record type** (S) - `{id, created_ts, attempt_count, next_attempt_ts, payload_json, byte_size}`.
- [ ] **Generate stable batch IDs** (XS) - UUID or random hex; no PII.

### Persistence on Failure

- [ ] **Detect deliverability failure** (M) - Network offline (`navigator.onLine=false`), fetch error, or retry-exhausted transient errors.
- [ ] **Serialize payload** (S) - JSON stringify only at flush time; ensure no prohibited data present by construction.
- [ ] **Write to IndexedDB** (M) - Add batch record asynchronously; record success/failure metrics.

### Retry Engine

- [ ] **Load pending batches on init** (M) - Open DB and read oldest batches up to a cap.
- [ ] **Retry on `online` event** (S) - Listen for `window.addEventListener('online', ...)`.
- [ ] **Retry on interval backoff** (S) - Periodic retry loop with bounded backoff.
- [ ] **Delete on success** (S) - Remove batch record after successful POST.
- [ ] **Update attempt metadata** (S) - Increment attempt count and set `next_attempt_ts` on transient failures.

### Bounded Storage

- [ ] **Add config limits** (S) - `max_batches` and `max_total_bytes` defaults; enforce deterministically.
- [ ] **Implement eviction** (M) - On insert, evict oldest until within caps; record eviction counters.
- [ ] **Prevent DB growth under attack** (S) - Refuse persistence if payload is too large; split batches or drop with diagnostics.

### Fallbacks & Robustness

- [ ] **Handle private browsing** (S) - IndexedDB open fails; disable persistence and rely on memory-only retry.
- [ ] **Handle quota exceeded** (S) - Catch `QuotaExceededError`; evict then retry once; else disable.
- [ ] **Avoid concurrent writers** (S) - Single-flight writes; queue requests to IDB.

### Diagnostics

- [ ] **Counters** (S) - `offline.persisted_batches`, `offline.evicted_batches`, `offline.retry_success`, `offline.retry_fail`.
- [ ] **Reason codes** (S) - `idb_unavailable`, `quota_exceeded`, `serialize_failed`, `payload_too_large`.

## Test Cases

### Happy Path

- **TC-001**: Simulate offline during flush; verify batch is written to IndexedDB and kept in memory for retry.
- **TC-002**: Restore network; verify oldest persisted batch is sent first and deleted on success.
- **TC-003**: Restart app while offline; verify persisted batches are loaded and retried on next online.

### Bounded Storage

- **TC-010**: Exceed `max_batches`; verify oldest batches are evicted deterministically.
- **TC-011**: Exceed `max_total_bytes`; verify eviction continues until under cap.
- **TC-012**: Single payload exceeds per-batch size limit; verify it is split or dropped with reason code.

### Suppression / Consent

- **TC-020**: Password field interaction; verify no persisted records are created.
- **TC-021**: Redacted region; verify no persisted records are created.
- **TC-022**: Consent denied; verify no persistence occurs (nothing to persist).

### Degraded Environments

- **TC-030**: IndexedDB unavailable (Safari private); verify persistence disabled and memory-only retry used.
- **TC-031**: IndexedDB throws `QuotaExceededError`; verify eviction attempted and reason codes recorded.
- **TC-032**: IndexedDB transaction aborts; verify no crash and batch remains in memory for retry.

### Concurrency / Ordering

- **TC-040**: Two flushes fail back-to-back; verify both batches persist and retry in FIFO order.
- **TC-041**: Retry loop runs while new persistence happens; verify no duplicate sends and correct deletion semantics.

### Performance

- **TC-050**: Verify no IndexedDB operations occur on keystroke handler path (only on flush/retry).
- **TC-051**: Persisting a typical batch (<50KB) completes asynchronously without long tasks.

### Security / Privacy

- **TC-060**: Verify persisted records contain no typed content and no raw DOM identifiers.
- **TC-061**: Verify diagnostics do not log raw payload JSON in production mode.

### Additional Coverage (Audit)

- **TC-EX-001**: US-7: Implement Offline Buffering with IndexedDB works in default configuration without errors.
- **TC-EX-002**: US-7: Implement Offline Buffering with IndexedDB works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-7: Implement Offline Buffering with IndexedDB produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-7: Implement Offline Buffering with IndexedDB throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- IndexedDB persistence is best-effort reliability, not a guarantee. When caps are reached, prefer dropping oldest with explicit diagnostics over unbounded growth.
