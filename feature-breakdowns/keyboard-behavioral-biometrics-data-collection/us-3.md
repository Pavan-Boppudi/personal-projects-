# US-3: Buffer and Transmit Events to Backend

**Feature**: Keyboard Behavioral Biometrics Data Collection
**Size**: M
**Phase**: MVP
**Dependencies**: US-2

## Description

As a fraud detection system, I need to buffer keyboard events in memory and transmit them to the backend API in batched JSON payloads (with session context, field contexts, and event tuples) triggered by buffer size, time intervals, or page unload, so that backend ML can process behavioral patterns with minimal network overhead.

## Acceptance Criteria

- [ ] Buffer events in memory array (max 100-200 events before flush)
- [ ] Auto-flush buffer when size threshold reached
- [ ] Auto-flush buffer on time interval (e.g., every 10 seconds)
- [ ] Flush buffer on page unload/visibility change
- [ ] Build JSON payload with session context + field contexts + events
- [ ] Send payload to backend API via POST request
- [ ] Include authentication headers if configured
- [ ] Handle network errors gracefully (log, don't crash)
- [ ] Support configurable API endpoint
- [ ] Clear buffer after successful transmission
- [ ] Keep buffer on transmission failure (retry later)
- [ ] Respect CORS and content-type headers
- [ ] Support custom payload transformers (optional)
- [ ] Zero dropped events in normal network conditions

## Technical Tasks

### Buffer Management

- [ ] **Create EventBuffer class** (S) - Manage in-memory event storage
- [ ] **Initialize buffer array** (XS) - Array<KeystrokeEvent> storage
- [ ] **Implement append method** (S) - Add event to buffer
- [ ] **Implement flush method** (M) - Clear buffer and return events
- [ ] **Track buffer size** (XS) - Count of events in buffer
- [ ] **Set buffer size threshold** (XS) - Config option (default 100 events)

### Flush Triggers

- [ ] **Implement size-based flush** (S) - Auto-flush when buffer reaches threshold
- [ ] **Implement time-based flush** (M) - setInterval to flush every N seconds
- [ ] **Implement unload flush** (M) - beforeunload event listener
- [ ] **Implement visibility change flush** (M) - visibilitychange event listener (page hidden)
- [ ] **Implement manual flush** (S) - Public API method for explicit flush
- [ ] **Clear interval on SDK destroy** (S) - Prevent memory leaks

### Payload Construction

- [ ] **Create PayloadBuilder class** (M) - Build JSON payload structure
- [ ] **Include session context** (S) - From SessionContext captured in US-1
- [ ] **Include field contexts** (S) - From FieldContext tracked in US-4 (may be empty in MVP)
- [ ] **Include events array** (S) - Array of 9-field tuples
- [ ] **Include mobile snapshots** (S) - From US-5 (may be empty in MVP)
- [ ] **Include keyboard state snapshots** (S) - From US-9 (may be empty in MVP)
- [ ] **Include timing snapshots** (S) - From US-6 (may be empty in MVP)
- [ ] **Validate payload structure** (M) - Ensure matches API spec
- [ ] **Minify payload** (S) - Remove whitespace, use compact keys if configured

### Network Transmission

- [ ] **Create NetworkTransmitter class** (M) - Handle API requests
- [ ] **Implement POST request** (M) - fetch() with POST method
- [ ] **Set content-type header** (XS) - "application/json"
- [ ] **Set authentication header** (S) - Bearer token or API key if configured
- [ ] **Set custom headers** (S) - Support user-defined headers
- [ ] **Configure API endpoint** (S) - From SDK config (e.g., "https://api.example.com/events")
- [ ] **Handle CORS preflight** (S) - Ensure backend supports CORS
- [ ] **Set request timeout** (S) - Abort request after N seconds (default 10s)

### Response Handling

- [ ] **Check response status** (M) - 200-299 = success, else error
- [ ] **Parse response JSON** (S) - Optional response data from backend
- [ ] **Log success** (S) - Console log in debug mode
- [ ] **Log errors** (M) - Console error with details
- [ ] **Emit success event** (S) - Optional callback for success
- [ ] **Emit error event** (S) - Optional callback for errors

### Error Handling

- [ ] **Handle network errors** (M) - fetch() rejection (offline, timeout, DNS failure)
- [ ] **Handle HTTP errors** (M) - 4xx, 5xx status codes
- [ ] **Handle timeout errors** (S) - AbortController timeout
- [ ] **Handle CORS errors** (S) - Detect and log CORS issues
- [ ] **Retry on transient errors** (M) - Retry 5xx errors with exponential backoff
- [ ] **Don't retry on client errors** (S) - 4xx errors should not retry
- [ ] **Keep buffer on failure** (M) - Don't clear buffer if transmission fails
- [ ] **Discard buffer on success** (M) - Clear buffer after 200 response

### Configuration

- [ ] **Define transmitter config** (S) - TypeScript interface for config
- [ ] **Accept API endpoint** (XS) - Required config option
- [ ] **Accept buffer size threshold** (XS) - Optional (default 100)
- [ ] **Accept flush interval** (XS) - Optional (default 10000ms)
- [ ] **Accept auth token** (XS) - Optional Bearer token
- [ ] **Accept custom headers** (XS) - Optional header object
- [ ] **Accept request timeout** (XS) - Optional (default 10000ms)
- [ ] **Accept retry config** (S) - Max retries, backoff multiplier

### Page Unload Handling

- [ ] **Listen for beforeunload** (M) - window.addEventListener('beforeunload')
- [ ] **Use sendBeacon API** (M) - navigator.sendBeacon() for guaranteed delivery
- [ ] **Fallback to sync XHR** (S) - If sendBeacon unavailable (deprecated but works)
- [ ] **Serialize payload** (S) - JSON.stringify() for sendBeacon
- [ ] **Handle unload timing** (S) - Flush must complete <100ms

## Test Cases

### Happy Path - Buffering

- **TC-001**: Append 1 event to buffer, verify buffer size = 1
- **TC-002**: Append 10 events, verify buffer size = 10
- **TC-003**: Append 100 events, verify buffer auto-flushes at threshold
- **TC-004**: Append event, manually flush, verify buffer cleared
- **TC-005**: Flush empty buffer, verify no API request sent

### Happy Path - Transmission

- **TC-010**: Flush buffer with 10 events, verify POST request sent to API endpoint
- **TC-011**: Verify request content-type is "application/json"
- **TC-012**: Verify request body contains session context
- **TC-013**: Verify request body contains events array (9-field tuples)
- **TC-014**: Receive 200 OK response, verify buffer cleared
- **TC-015**: Verify authentication header included if token configured

### Flush Triggers

- **TC-020**: Buffer reaches size threshold (100), verify auto-flush triggered
- **TC-021**: Wait 10 seconds, verify time-based flush triggered
- **TC-022**: Navigate away from page, verify beforeunload flush triggered
- **TC-023**: Switch tab (page hidden), verify visibilitychange flush triggered
- **TC-024**: Call manual flush API, verify immediate flush

### Payload Structure

- **TC-030**: Flush buffer, verify payload includes sessionId
- **TC-031**: Verify payload includes deviceFingerprintId
- **TC-032**: Verify payload includes networkFingerprintId
- **TC-033**: Verify payload includes events array with correct structure
- **TC-034**: Verify payload includes sdkVersion
- **TC-035**: Verify payload includes all session context fields
- **TC-036**: Verify payload JSON is valid (can be parsed)
- **TC-037**: Flush with 0 events, verify empty events array

### Error Cases - Network

- **TC-040**: Offline (network unavailable), verify fetch() rejects
- **TC-041**: Request timeout (>10s), verify request aborted
- **TC-042**: DNS failure, verify error logged
- **TC-043**: API endpoint unreachable (wrong URL), verify error logged
- **TC-044**: CORS error (missing headers), verify error logged

### Error Cases - HTTP

- **TC-050**: Backend returns 400 Bad Request, verify error logged, buffer cleared
- **TC-051**: Backend returns 401 Unauthorized, verify error logged, buffer cleared
- **TC-052**: Backend returns 403 Forbidden, verify error logged, buffer cleared
- **TC-053**: Backend returns 404 Not Found, verify error logged, buffer cleared
- **TC-054**: Backend returns 500 Internal Server Error, verify retry scheduled
- **TC-055**: Backend returns 502 Bad Gateway, verify retry scheduled
- **TC-056**: Backend returns 503 Service Unavailable, verify retry scheduled

### Retry Logic

- **TC-060**: Transmission fails with 500, verify retry after 1s
- **TC-061**: Retry fails again, verify retry after 2s (exponential backoff)
- **TC-062**: Retry succeeds on 3rd attempt, verify buffer cleared
- **TC-063**: Retry fails 5 times, verify buffer discarded (give up)
- **TC-064**: Don't retry on 400 errors, verify no retry scheduled
- **TC-065**: Retry while new events arrive, verify new events buffered separately

### Buffer Persistence on Failure

- **TC-070**: Transmission fails, verify buffer NOT cleared
- **TC-071**: Append new events after failure, verify buffer grows
- **TC-072**: Retry succeeds, verify all events (old + new) transmitted
- **TC-073**: Transmission succeeds, verify buffer cleared immediately

### Configuration

- **TC-080**: Initialize with custom API endpoint, verify used in POST request
- **TC-081**: Initialize with buffer size 50, verify flush at 50 events
- **TC-082**: Initialize with flush interval 5s, verify flush every 5s
- **TC-083**: Initialize with auth token, verify Authorization header sent
- **TC-084**: Initialize with custom headers, verify headers included
- **TC-085**: Initialize with timeout 5s, verify request aborts after 5s

### Page Unload

- **TC-090**: Navigate away, verify sendBeacon called
- **TC-091**: Verify sendBeacon payload is valid JSON
- **TC-092**: sendBeacon unavailable, verify fallback to sync XHR
- **TC-093**: Close browser tab, verify events sent before unload
- **TC-094**: Refresh page, verify events flushed before refresh

### Edge Cases

- **TC-100**: Flush while previous flush in progress, verify queued or merged
- **TC-101**: Flush with very large buffer (10,000 events), verify payload size reasonable
- **TC-102**: Payload exceeds 1MB, verify split into multiple requests
- **TC-103**: Backend response is not JSON, verify graceful handling
- **TC-104**: Backend response is empty, verify no error
- **TC-105**: Flush interval fires while offline, verify no error
- **TC-106**: Multiple tabs open, verify each sends separate payloads

### Performance Tests

- **TC-110**: Flush 100 events, verify transmission completes <100ms (on fast network)
- **TC-111**: Flush 1000 events, verify payload serialization <50ms
- **TC-112**: Flush 10,000 events, verify memory usage reasonable
- **TC-113**: Continuous typing (1000 events), verify no memory leaks
- **TC-114**: Measure CPU during flush, verify <5% CPU

### Security Tests

- **TC-120**: Verify HTTPS used for API endpoint (if configured)
- **TC-121**: Verify auth token not logged in console (even in debug mode)
- **TC-122**: Verify payload does not contain keystroke content
- **TC-123**: Man-in-the-middle attack, verify request fails (HTTPS only)
- **TC-124**: Verify credentials not included in CORS request unless configured

### Browser Compatibility

- **TC-130**: Flush on Chrome desktop, verify fetch() works
- **TC-131**: Flush on Firefox desktop, verify fetch() works
- **TC-132**: Flush on Safari desktop, verify fetch() works
- **TC-133**: Flush on Edge desktop, verify fetch() works
- **TC-134**: Flush on Chrome mobile, verify fetch() works
- **TC-135**: Flush on Safari mobile, verify sendBeacon works on unload
- **TC-136**: Flush on old browser without fetch(), verify XHR fallback

### Cross-Platform Tests

- **TC-140**: Flush on Windows, verify request sent
- **TC-141**: Flush on macOS, verify request sent
- **TC-142**: Flush on Linux, verify request sent
- **TC-143**: Flush on Android, verify request sent
- **TC-144**: Flush on iOS, verify request sent

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

**Flush Strategies**:
- **Size-based**: Prevents memory overflow, ensures regular transmission
- **Time-based**: Ensures events sent even during idle periods
- **Unload**: Prevents data loss when user navigates away
- **Visibility**: Saves bandwidth when user switches tabs

**sendBeacon vs fetch()**:
- `navigator.sendBeacon()` is best for page unload (guaranteed delivery)
- sendBeacon is fire-and-forget (no response handling)
- Use fetch() for normal flushes (allows response handling)
- Fallback to sync XHR if sendBeacon unavailable (deprecated but works)

**Retry Strategy**:
- Retry on 5xx errors (server issues, likely transient)
- Don't retry on 4xx errors (client issues, won't succeed)
- Exponential backoff: 1s, 2s, 4s, 8s, 16s
- Max 5 retries before giving up
- Keep buffer during retries, discard after max retries

**Payload Size**:
- Each 9-field tuple: ~50-100 bytes JSON
- 100 events: ~5-10KB
- Session context: ~2-5KB
- Total payload: ~7-15KB per flush
- If payload >1MB, split into multiple requests

**CORS Configuration**:
- Backend must set `Access-Control-Allow-Origin` header
- Backend must allow `Content-Type: application/json`
- If using auth, backend must allow `Authorization` header
- Preflight (OPTIONS) request sent by browser automatically

**Performance**:
- JSON.stringify() is fast (<1ms for 100 events)
- fetch() is async, doesn't block UI
- sendBeacon() is async, optimized for unload

**Memory Management**:
- Clear buffer immediately after successful transmission
- Don't let buffer grow unbounded (enforce max size)
- Use WeakMap for event references if possible

## Related Stories

- **Blocks**: US-7 (offline buffering extends this)
- **Blocked By**: US-2 (needs events to buffer)
- **Related**: US-11 (performance optimization), US-12 (error handling)
