# SDK Data Collection Hardening (Unbreakable Mode) - JavaScript SDK

**Status:** Draft
**Priority:** Critical
**Owner:** kbio Engineering Team
**Created:** 2026-01-31
**Last Updated:** 2026-01-31

This document defines non-negotiable hardening requirements so the SDK is "unbreakable" in production: it must not crash host apps, must not leak sensitive data, and must remain useful under real-world constraints (offline, restricted browsers, privacy tools).

## Invariants (Must Always Hold)

1. **Never break the host app**
   - No uncaught exceptions from collectors/transport.
   - No blocking unload.
   - No long tasks >50ms attributable to the SDK on the hot path.

2. **No third-party network calls**
   - SDK may only call the configured `endpoint` (customer backend / kbio backend).
   - No browser calls to public IP / geo / reputation providers.

3. **No prohibited data**
   - Never transmit keystroke contents, DOM text, input values, clipboard contents, or screen/audio/video streams.
   - Normalize URLs (strip query/hash by default).

4. **Consent and redaction are capture-time**
   - Suppress capture before buffering (not “collect then delete”).
   - Opt-out must stop collectors immediately and clear queued data per policy.

5. **Idempotent delivery**
   - Every payload has `payload_id`; retries resend the same `payload_id`.
   - Backend dedupes by `payload_id` (`X-Idempotency-Key`).

6. **Bounded resource usage**
   - Hard caps on memory/queue growth (bytes + age).
   - Adaptive throttling when backpressure is high (drop policy + tier downgrade).

## Required Mechanisms

- Safe wrappers + timeouts around every probe (see `features/cross-browser-cross-device-support.md`).
- Queueing + retry + backpressure (see `features/sdk-transport-batching-retry.md`).
- Adaptive throttling/sampling under load (see `features/sdk-adaptive-sampling-backpressure.md`).
- Multi-tab coordination (optional) to prevent duplicate flushing (see `features/sdk-multi-tab-coordination.md`).
- Diagnostics/health surfaces (see `features/sdk-observability-diagnostics.md`).
- Performance budget enforcement in CI (see `features/sdk-performance-budget-harness.md`).
- Canonical payload contract (see `features/sdk-data-payload-schema.md`).
- Privacy/consent gating and URL redaction (see `features/privacy-consent-compliance-controls.md`).

## Standard Reason Codes (Recommended)

Use stable, enumerable reason codes so backend and customers can interpret degraded data consistently:

- `UNAVAILABLE_OR_BLOCKED` (API missing or blocked by browser/privacy tools)
- `THREW` (API present but throws when used)
- `TIMEOUT` (probe exceeded time budget and was aborted)
- `DISABLED_BY_TIER` (disabled due to `privacy.collection_tier`)
- `DISABLED_BY_CONFIG` (disabled by customer config/module flag)
- `CONSENT_DENIED` (blocked by consent gating)
