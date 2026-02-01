# US-9: Transmission Retry on Failure

**Feature**: Continuous Authentication & Event Modes
**Size**: M
**Phase**: V1
**Dependencies**: US-2 (Continuous Auth), US-4 (Single Event)

## Description

Implement retry logic for failed transmissions including buffer preservation, exponential backoff for rate limiting, and error-specific handling (network, HTTP 4xx, HTTP 5xx).

## Acceptance Criteria

- [ ] Failed transmissions preserve buffers for retry
- [ ] Network errors trigger retry on next interval
- [ ] HTTP 5xx errors trigger retry with backoff
- [ ] HTTP 429 (rate limit) triggers exponential backoff
- [ ] HTTP 401 errors stop transmissions (invalid API key)
- [ ] Retry includes original data plus new data since failure

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Implement error detection in Transmitter.send() (S)
- [ ] Add buffer preservation on failure (already in US-6) (XS)
- [ ] Implement retry logic in next timer interval (S)
- [ ] Add exponential backoff for rate limiting (M)
- [ ] Add error type classification (network, 4xx, 5xx) (S)
- [ ] Add max retry limit (optional) (S)
- [ ] Add retry count tracking (S)
- [ ] Add error logging with retry status (S)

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

- **TC-001**: Retry after network failure
  - Given: Transmission fails (network timeout) at t=10s
  - When: Next timer interval at t=20s
  - Then: Retry transmission with data from t=0s to t=20s

- **TC-002**: Successful retry clears buffers
  - Given: First attempt failed, retry succeeds
  - When: Retry completes
  - Then: Buffers cleared, fresh collection starts

### Error Cases

- **TC-010**: Network timeout preserves buffers
  - Given: Transmission times out
  - When: Error caught
  - Then: Buffers NOT cleared

- **TC-011**: HTTP 500 triggers retry
  - Given: Backend returns 500
  - When: Error caught
  - Then: Buffers preserved, retry on next interval

- **TC-012**: HTTP 429 triggers backoff
  - Given: Backend returns 429 (rate limited)
  - When: Error caught
  - Then: Next retry delayed by backoff period (e.g., 30s)

- **TC-013**: HTTP 401 stops transmissions
  - Given: Backend returns 401 (unauthorized)
  - When: Error caught
  - Then: Timer stopped, no further retries, error logged

- **TC-014**: Multiple consecutive failures
  - Given: Transmission fails 3 times in a row
  - When: Each failure occurs
  - Then: Buffers preserved, retry count increments, backoff increases

### Edge Cases

- **TC-020**: Retry includes new data
  - Given: Failed at t=10s with events 1-50, new events 51-70 collected
  - When: Retry at t=20s
  - Then: Transmission includes events 1-70

- **TC-021**: Max retry limit reached
  - Given: Transmission failed 10 times
  - When: Max retries exceeded
  - Then: Stop retrying, log critical error, optionally clear buffers

- **TC-022**: Backoff reset after success
  - Given: Backoff at 60s after failures
  - When: Retry succeeds
  - Then: Backoff reset to normal interval

### Performance Tests

- **TC-030**: Retry doesn't block UI
  - Given: Retry in progress
  - When: User interacting
  - Then: UI responsive

### Additional Coverage (Audit)

- **TC-EX-001**: US-9: Transmission Retry on Failure works in default configuration without errors.
- **TC-EX-002**: US-9: Transmission Retry on Failure works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-9: Transmission Retry on Failure produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-9: Transmission Retry on Failure throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-9: Transmission Retry on Failure stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-9: Transmission Retry on Failure (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

**Retry Logic:**
```typescript
private backoffMultiplier = 1;

async triggerTransmission(source: string, action?: string): Promise<void> {
  try {
    const payload = this.payloadBuilder.buildPayload(mode, action);
    await this.transmitter.send(payload);

    // Success
    this.clearBuffers();
    this.lastTransmissionTime = Date.now();
    this.backoffMultiplier = 1; // Reset backoff
  } catch (error) {
    if (error.status === 429) {
      this.backoffMultiplier *= 2; // Exponential backoff
      console.warn(`kbio: Rate limited, backing off ${this.backoffMultiplier}x`);
    } else if (error.status === 401) {
      this.continuousAuthController.stop();
      console.error('kbio: Unauthorized, stopping transmissions');
    } else {
      console.error('kbio: Transmission failed, will retry', error);
    }
    // Buffers preserved for retry
  }
}
```

## Related Stories

- **Blocked By**: US-2, US-4 (extends transmission logic)
- **Related**: US-6 (buffer preservation critical for retry)
