# US-4: WebRTC availability boolean only

**Feature**: Network Telemetry Data Collection
**Size**: S
**Phase**: MVP
**Dependencies**: None

## Description

As a risk engine, I want to know whether WebRTC APIs are available, so the backend can interpret why certain network-related signals are absent without collecting privacy-sensitive WebRTC artifacts.

## Acceptance Criteria

- [ ] Collect boolean `telemetry.network.signals.webrtc.available`
- [ ] Do not create peer connections, gather ICE candidates, or extract IPs in standard tiers
- [ ] If WebRTC APIs are blocked/unavailable, report available=false
- [ ] Never throws uncaught exceptions

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Implement WebRTC availability detection (XS)
  - Check `RTCPeerConnection` existence safely
  - Do not invoke it; presence only

- [ ] Wire mapping (XS)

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
- [ ] **Rate limiting/backpressure** (S) - Add caps and deterministic drop policy where high-volume data exists.

## Test Cases

### Happy Path

- **TC-001**: RTCPeerConnection present => available=true
- **TC-002**: RTCPeerConnection absent => available=false

### Error Cases

- **TC-010**: Accessing RTCPeerConnection throws (hardened env) => available=false, no crash

### Security/Privacy Tests

- **TC-040**: No ICE gathering occurs (no peer connection created)
- **TC-041**: Payload contains only boolean availability and no WebRTC candidate artifacts

### Cross-Browser Tests

- **TC-050**: Safari-like restrictions => available computed safely

### Additional Coverage (Audit)

- **TC-EX-001**: US-4: WebRTC availability boolean only works in default configuration without errors.
- **TC-EX-002**: US-4: WebRTC availability boolean only works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-4: WebRTC availability boolean only produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-4: WebRTC availability boolean only throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-4: WebRTC availability boolean only stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-4: WebRTC availability boolean only (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-4: WebRTC availability boolean only degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-4: WebRTC availability boolean only degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- This feature intentionally avoids WebRTC “leak detection” because it is privacy sensitive and unreliable across modern browsers.
