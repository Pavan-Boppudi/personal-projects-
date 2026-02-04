# US-3: Support async execution (queue lifecycle + polling/webhooks)

**Feature**: Image Intake and Analysis API
**Feature ID**: analysis-api
**Size**: L
**Phase**: MVP
**Dependencies**: US-1

## Description

As a platform engineer integrating fraud tooling, I want to submit an analysis request asynchronously and track its lifecycle so that I can handle high throughput reliably without blocking my workflows.

## Acceptance Criteria

- [ ] Async mode returns `202 Accepted` with `analysis_id` quickly (bounded latency).
- [ ] `GET /v1/analyses/{analysis_id}` supports polling and returns `status` (`queued|running|completed|failed`).
- [ ] Status transitions are monotonic and persisted with timestamps.
- [ ] At-least-once worker execution does not duplicate results or corrupt status.
- [ ] Optional webhooks (if enabled) deliver completion events in an idempotent, retry-safe way.
- [ ] Unknown `analysis_id` returns a stable not-found behavior (`404` preferred).
- [ ] Partial outages (queue/storage) produce safe error behavior and stable error codes.

## Technical Tasks

- [ ] Define analysis lifecycle state machine and allowed transitions. (S)
- [ ] Implement `POST /v1/analyses` async response shape (`202` + `analysis_id`). (S)
- [ ] Implement job enqueue with backpressure handling and bounded enqueue time. (M)
- [ ] Implement worker execution with idempotent writes to results store. (M)
- [ ] Implement `GET /v1/analyses/{analysis_id}` with tenant-scoped lookup and status/result response. (S)
- [ ] Implement retry policy for transient worker failures (bounded attempts + dead-lettering). (M)
- [ ] Implement optional webhook emission on completion with signing and retries (if enabled). (M)
- [ ] Implement idempotency keys for `POST` (tenant-scoped) with replay window. (M)
- [ ] Add integration tests for lifecycle transitions, retries, and idempotency. (M)

## Test Cases

For deeper coverage, see `test-matrix.md` (section D) and `features/customer-integrations-and-webhooks.md`.

### Happy Path

- **TC-001**: Async `POST` returns `202` with `analysis_id` within latency budget.
- **TC-002**: Polling immediately returns `status=queued`.
- **TC-003**: Polling later returns `status=completed` and result payload.
- **TC-004**: Status transitions `queued → running → completed` are monotonic.
- **TC-005**: Completed results are readable repeatedly and do not change across reads.
- **TC-006**: Optional webhook (if enabled) is delivered once logically (idempotent consumer).

### Error Cases

- **TC-007**: Unknown `analysis_id` returns `404` deterministically.
- **TC-008**: Queue unavailable returns stable error behavior on `POST` (e.g., `503` + `QUEUE_UNAVAILABLE`).
- **TC-009**: Worker timeout results in `status=failed` with stable error code (`ANALYSIS_TIMEOUT`) or retry per policy.
- **TC-010**: Worker crash mid-run results in safe retry and consistent final state.
- **TC-011**: Results store unavailable yields stable error behavior (`503`) without corrupting job.
- **TC-012**: Webhook delivery failure retries with backoff and stops at max attempts.
- **TC-013**: Polling rate limit returns `429` without blocking job completion.
- **TC-014**: Idempotency key with same request returns same `analysis_id`.

### Edge Cases

- **TC-015**: Duplicate worker execution does not create duplicate result rows.
- **TC-016**: Concurrent pollers do not race or partially serialize results.
- **TC-017**: Idempotency keys are isolated per tenant (no cross-tenant collisions).
- **TC-018**: Result expiry/retention behavior is consistent (expired result returns configured behavior).
- **TC-019**: Large backlog does not increase `POST` time significantly (still enqueue-fast).
- **TC-020**: Cancellation (if supported) transitions to correct terminal state.

### Non-Functional

- **TC-021**: Lifecycle metrics exist (queue depth, processing time, success/failure rate).
- **TC-022**: Traces stitch together request → enqueue → worker → store → read.
- **TC-023**: p95 completion time SLO tracking works and alerts can be configured.

### Security / Abuse

- **TC-024**: Cross-tenant `analysis_id` polling returns `404` (or `403`) consistently.
- **TC-025**: Webhook payloads are signed and include no sensitive raw artifacts by default.

## Implementation Notes

- Decide and document: (a) not-found semantics (`404` vs `403`), (b) idempotency key format and replay window, (c) webhook schema and signing.

## Related Stories

- Blocks: US-4, US-5, US-6, US-7
- Blocked By: US-1
- Related: US-2
