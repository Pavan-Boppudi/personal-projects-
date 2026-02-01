# Continuous Risk Scoring API (Client) - JavaScript SDK

**Status:** Draft
**Priority:** Critical
**Owner:** kbio Engineering Team
**Created:** 2026-01-31
**Last Updated:** 2026-01-31

---

## Overview

### Summary

**A developer-friendly client API for real-time risk decisions**: A small, promise-based SDK API that lets applications request a risk score (and optional explainability metadata) for the current session or for a critical action. This feature bridges "data collection" to "decisioning" while keeping the Web SDK lightweight and focused: the SDK collects signals, ships them efficiently, and retrieves a risk result from the backend in <100ms p95 (PRD target), with fail-secure behavior when the backend is unavailable.

### Problem Statement

Customers need an actionable output from collected telemetry. Without a standardized API:

- Developers invent bespoke request flows and get it wrong (wrong timing, missing identity, missing buffers)
- Risk scores become slow or unreliable (too many calls, no caching)
- Apps cannot implement consistent step-up logic across flows (login, transfer, settings changes)
- Failures lead to insecure "fail open" behavior

### Goals

**Primary Goals:**

1. **Simple API**: `kbio.getRiskScore()` and `kbio.getAssessment()` (score + metadata) with sensible defaults.
2. **Critical Action Support**: Provide an API to score a specific action and optionally force a flush of latest buffers.
3. **Low Latency & Caching**: Avoid redundant scoring calls; cache last assessment with TTL.
4. **Fail Secure**: If scoring fails, return a clear error and an optional recommended fallback action for the app.
5. **Explainability**: Optional "top factors" metadata for security teams (not end users), aligned with ETHOS.

**Secondary Goals:**

- Provide hooks/events for customers to log score changes (without sensitive telemetry)
- Provide a consistent error model across network timeouts, 4xx, 5xx

### Non-Goals

- Implementing the scoring model in the browser (all scoring is backend)
- Providing a full policy engine (customer applies score to their own step-up rules)

---

## User Stories

### Primary User Story

**As a** frontend developer,
**I want** a one-line API to fetch the current session risk score,
**So that** I can trigger step-up authentication only when needed.

### Additional User Stories

1. **As a** security engineer,
   **I want** explainability fields for a score (top contributing signals),
   **So that** I can investigate anomalies without guessing.

2. **As a** product engineer,
   **I want** consistent error handling and fail-secure recommendations,
   **So that** outages do not silently weaken security.

---

## Functional Requirements

### Core Functionality

#### 1. Public APIs

Required:

- `kbio.getRiskScore(options?): Promise<number>`
  - Returns `0..100` integer score.
- `kbio.getAssessment(options?): Promise<KbioAssessment>`
  - Returns score plus explainability and metadata.

Options:
- `forceFlush?: boolean` (default false)
  - When true, flush pending buffers before requesting assessment.
- `action?: { name: string, id?: string }`
  - For scoring a specific critical action (login, transfer, password_change).
- `timeoutMs?: number` (default 150)
  - Client-side timeout for assessment request.
- `cacheTtlMs?: number` (default 2000)
  - Return cached assessment if fresh.

Optional (but recommended):
- `kbio.onAssessment(cb: (a: KbioAssessment) => void): () => void`
  - Subscribe to new assessments (when fetched via APIs or periodic polling).

#### 2. Assessment Shape

Minimum required:

```json
{
  "score": 72,
  "decision": "challenge_recommended",
  "risk_level": "medium",
  "assessment_id": "asmt_...",
  "session_id": "sess_...",
  "device_id": "dev_...",
  "calculated_at": "2026-01-31T20:15:10.000Z",
  "expires_at": "2026-01-31T20:15:12.000Z",
  "top_factors": [
    { "signal": "behavioral_mouse", "weight": 0.35, "summary": "Robotic movement pattern" },
    { "signal": "network_proxy", "weight": 0.22, "summary": "Datacenter ASN" }
  ]
}
```

Notes:
- `top_factors.summary` must be safe for security teams; never expose sensitive or raw telemetry.
- `decision` is optional but helps customers implement consistent policies.

#### 3. Network Calls

Two-step recommended flow:

1. Ensure latest telemetry is queued/sent (`forceFlush`).
2. Request assessment:
   - `POST /v1/assessments`
   - Body includes identity context, latest payload ids, and optional action metadata.

SDK must support:
- Retries for idempotent assessment requests (safe retry on network errors)
- Circuit breaker to avoid hammering backend during outage

#### 4. Fail-Secure Behavior

When `getRiskScore/getAssessment` fails, SDK must return a structured error:

- `code`: `TIMEOUT` | `NETWORK` | `BACKEND_5XX` | `UNAUTHORIZED` | `CONSENT_DENIED` | `NOT_INITIALIZED`
- `message`: developer-friendly, actionable
- `recommended_action`: `CHALLENGE` | `DENY` | `ALLOW` | `RETRY`

Default recommended action (configurable):
- If scoring fails unexpectedly: `CHALLENGE` (ETHOS "fail secure, not open")

---

## Technical Implementation

### Architecture Overview

Add an `AssessmentClient` responsible for:

- Request construction and authentication
- Timeout handling and retries
- Caching and dedupe (in-flight request coalescing)
- Consistent error model

### Components Affected

#### New Components

- `AssessmentClient`
- `AssessmentCache` (in-memory, optional storage-backed)

#### Modified Components

- Transport layer: to support `flush()` semantics used by `forceFlush`
- IdentityManager: provides device/session/user context
- PrivacyManager: blocks assessment calls if consent denied/unknown (depending on config)

### API Changes

New public APIs:
- `getRiskScore`, `getAssessment`, optional `onAssessment`

### Integration Points

**Integration: Continuous Authentication & Event Modes**
- Interaction Type: Depends on
- Changes Required: Provide `flush()` to send buffered data immediately for action scoring.
- Impact Assessment: High
- Backward Compatibility: Additive; does not change default modes.

**Integration: Session & Identity Management**
- Interaction Type: Depends on
- Changes Required: Ensure assessment request always contains session_id/device_id and optional user hashes (if integrator set them via `kbio.identify()`).
- Impact Assessment: Medium
- Backward Compatibility: Additive.

**Integration: Privacy, Consent, and Compliance Controls**
- Interaction Type: Depends on
- Changes Required: Block assessments if consent required but not granted; return `CONSENT_DENIED`.
- Impact Assessment: High
- Backward Compatibility: Behavior depends on consent config.

---

## Edge Cases & Error Scenarios

1. **Assessment requested before init**
   - Error: `NOT_INITIALIZED`
   - Message: "kbio.init(...) must be called before getRiskScore()."
2. **Consent required but not granted**
   - Error: `CONSENT_DENIED`
   - Message: "Consent is required before requesting risk assessment."
3. **Backend timeout**
   - Error: `TIMEOUT`, recommended_action=`CHALLENGE`
4. **401 Unauthorized (bad api_key / invalid credentials)**
   - Error: `UNAUTHORIZED`, recommended_action=`DENY`
5. **Offline**
   - Error: `NETWORK`, recommended_action=`CHALLENGE`

---

## Test Cases

### Unit Tests

**Test: In-flight dedupe**
- Given: two calls to getAssessment() concurrently
- When: first request in-flight
- Then: only one network call occurs; both promises resolve to same assessment

**Test: Cache TTL**
- Given: cached assessment age < cacheTtlMs
- When: getRiskScore() called
- Then: returns cached score without network call

### Integration Tests

**Test: forceFlush triggers transport flush**
- Given: pending buffers exist
- When: getAssessment({forceFlush:true})
- Then: transport flush called before assessment request

### E2E Tests

**Test: Critical action scoring**
- Given: user on transfer page, action configured
- When: app calls getAssessment({action:{name:'transfer'}, forceFlush:true})
- Then: assessment includes action metadata and a fresh calculated_at timestamp

---

## Privacy & Security

- Assessments never include raw telemetry.
- SDK must avoid logging assessment payloads in production unless explicit debug mode is enabled.

---

## Performance Considerations

- Default timeout 150ms (configurable) to meet UX constraints.
- Cache and dedupe reduce backend load and improve latency.
