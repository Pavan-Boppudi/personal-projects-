# Privacy, Consent, and Compliance Controls - JavaScript SDK

**Status:** Draft
**Priority:** Critical
**Owner:** kbio Engineering Team
**Created:** 2026-01-31
**Last Updated:** 2026-01-31

---

## Overview

### Summary

**Privacy-first controls as first-class SDK APIs**: A unified privacy and consent layer that gates all data collection, enforces data minimization defaults, prevents sensitive-data capture (especially from forms), and provides explicit opt-out / deletion primitives. This feature operationalizes the ETHOS principles of privacy-first intelligence, auditability, and fail-secure behavior by ensuring the SDK only collects data when allowed, can prove what it collected (and why), and can stop collection instantly without breaking the host app.

### Problem Statement

Behavioral biometrics and device/network signals are powerful but sensitive. Without strong privacy and compliance controls, a Web SDK risks:

- Collecting before consent in jurisdictions requiring opt-in
- Capturing sensitive form interactions (password/SSN/credit card) even as metadata
- Being impossible to audit (what was collected, when, under what configuration)
- Making it hard for customers to honor opt-out, DNT, or deletion requests
- Creating regulatory risk (GDPR/CCPA/ePrivacy) and reputational risk

### Goals

**Primary Goals:**

1. **Consent Gating**: No collection until consent requirements are satisfied (configurable per customer, per region, per mode).
2. **Data Minimization by Default**: Collect only signals necessary for fraud / continuous trust assessment, with explicit opt-in for "extended" signals.
3. **Sensitive-Data Protection**: Strong default filtering to avoid password/content capture and to suppress collection inside sensitive inputs and forms.
4. **User Control**: Provide opt-out and reset APIs that immediately stop collection and clear local identifiers (where feasible).
5. **Auditability**: Emit a local, customer-accessible "collection audit record" for each payload describing consent state, active modules, and redaction decisions.
6. **Fail Secure**: If consent state is unknown or storage is unavailable, default to not collecting or to a reduced, non-invasive mode (customer-configurable).

**Secondary Goals:**

- Support customer-provided consent integrations (CMPs) without locking into one vendor
- Respect browser and user privacy signals (Do Not Track / Global Privacy Control) where applicable
- Provide privacy-safe debugging tooling (no raw content in logs)

### Non-Goals

- Providing a full CMP UI (the SDK integrates with CMPs; it does not replace them)
- Implementing server-side retention and deletion (backend concern), except sending metadata needed to honor those policies
- Recording DOM snapshots, screen recordings, or keystroke contents (explicitly forbidden)

---

## User Stories

### Primary User Story

**As a** compliance/privacy officer,
**I want** configurable consent gating and strict data minimization defaults,
**So that** kbio can be deployed without violating privacy regulations or collecting sensitive data.

### Additional User Stories

1. **As a** frontend developer,
   **I want** simple APIs to set consent state and opt users out,
   **So that** I can integrate with my existing CMP and account settings UI in minutes.

2. **As a** security engineer,
   **I want** an auditable record of what data was collected and under what consent state,
   **So that** I can answer incident and regulatory questions with evidence.

---

## Functional Requirements

### Core Functionality

#### 1. Consent Model

Support three consent modes:

1. `privacy.consent_mode: 'required'` (default for GDPR-like regions)
   - SDK collects nothing until explicit consent is provided via API (`kbio.setConsent(...)`).
2. `privacy.consent_mode: 'optional'`
   - SDK can collect immediately (customer asserts they have legal basis without explicit SDK gating).
3. `privacy.consent_mode: 'disabled'`
   - SDK does not check consent at all (not recommended; for controlled enterprise environments only).

Consent states:
- `unknown` (startup)
- `granted`
- `denied`

Consent scope:
- Minimum: a single boolean `fraudPrevention: boolean`
- Optional: category flags (future-proofing), e.g. `behavioral`, `device`, `network`

#### 2. Public APIs

Required:
- `kbio.setConsent(consent: { fraudPrevention: boolean }, source?: string): void`
  - Transitions consent state to granted/denied.
  - Immediately starts/stops collectors based on consent state.
- `kbio.getConsent(): { state: 'unknown'|'granted'|'denied', updatedAt?: string, source?: string }`
- `kbio.optOut(reason?: string): Promise<void>`
  - Equivalent to deny + clears locally stored identifiers and buffered telemetry.
- `kbio.optIn(source?: string): void`
  - Equivalent to grant (if allowed by `privacy.consent_mode`).

Optional but recommended:
- `kbio.reset(): Promise<void>`
  - Clears SDK local state (device id, session id, queued payloads) and re-initializes to consent `unknown`.

#### 3. Sensitive-Data Protection (Redaction / Suppression)

Default protections (always on):

- Keyboard: collect timing metadata only (never key values/characters).
- Suppress all keyboard and mouse collection within:
  - `input[type="password"]`
  - `input[type="email"]` (configurable)
  - `input[type="tel"]` (configurable)
  - `input[type="number"]` (configurable)
  - Elements with `autocomplete` values commonly used for sensitive data (configurable allow/deny list)
- Suppress collection for elements marked by the customer:
  - Attribute: `data-kbio-redact="true"`
  - Class: `.kbio-redact`
- Optional config to suppress collection for entire routes (e.g. `/payment`, `/settings/security`)

Explicitly forbidden:
- Capturing raw input values, DOM text, clipboard contents, or screen content.

URL safety (default):
- `context.page.url` must be normalized to origin + pathname only (strip query + hash) to avoid leaking PII in URLs.
- If customers need specific query params, support an explicit allowlist (never send full query by default).

#### 4. Data Minimization Tiers

Provide a simple tiering mechanism:

- `privacy.collection_tier: 'minimal' | 'standard' | 'extended'`
  - `minimal`: low-risk signals only, designed to satisfy strict privacy constraints.
  - `standard`: default, aligned with PRD MVP.
  - `extended`: additional entropy signals, opt-in only, and must pass a privacy review checklist.

Each module (device/network/mouse/keyboard) must map its signals into tiers and document the mapping in its feature spec.

#### 5. Privacy Signals (DNT / GPC)

If enabled via config, respect:
- Do Not Track (`navigator.doNotTrack` where present; commonly `"1"` means enabled)
- Global Privacy Control (`navigator.globalPrivacyControl === true` where supported)

Behavior when active:
- Treat as consent denied unless customer overrides explicitly (config `privacy.respect_privacy_signals: boolean`).

Implementation notes:
- Treat `navigator.doNotTrack === "1"` as enabled; treat `"0"`/`null`/`undefined` as not enabled.
- Some browsers expose DNT via `window.doNotTrack` or `navigator.msDoNotTrack`; if present, prefer a conservative interpretation in strict mode.

#### 6. Audit Records (Local)

For each payload transmission (and optionally each queued payload), include a minimal, non-sensitive audit object:

- consent state
- active modules
- collection tier
- redaction/suppression counters (e.g., "keyboardSuppressedEvents": 42)
- privacy signals observed (DNT/GPC)
- SDK version + schema version

This audit object is sent to backend and also available locally via diagnostics.

---

## Technical Implementation

### Architecture Overview

Introduce a cross-cutting `PrivacyManager` that:

- Owns consent state and persistence (if allowed)
- Exposes gating decisions to all collectors
- Applies redaction/suppression rules at event-capture time (not just at send time)
- Produces a per-payload audit record

Data flow:

1. `kbio.init(config)` creates `PrivacyManager` first
2. Collectors register with `PrivacyManager` and listen for consent changes
3. On capture, collector calls `privacy.shouldCollect(eventContext)` and `privacy.shouldSuppress(elementContext)`
4. On send/queue, `Transport` attaches `privacy.buildAuditRecord()`

### Data Model

Add a `privacy` block to the common payload envelope:

```json
{
  "privacy": {
    "consent_state": "granted",
    "consent_source": "cmp:oneTrust",
    "consent_updated_at": "2026-01-31T20:15:10.000Z",
    "collection_tier": "standard",
    "respect_privacy_signals": true,
    "privacy_signals": { "dnt": false, "gpc": false },
    "suppression": {
      "keyboard_suppressed_events": 12,
      "mouse_suppressed_windows": 3,
      "redacted_elements_seen": 5
    }
  }
}
```

### API Changes

New public APIs:
- `setConsent`, `getConsent`, `optOut`, `optIn`, `reset`

New internal APIs:
- `PrivacyManager.shouldCollect(...)`
- `PrivacyManager.shouldSuppressElement(element)`
- `PrivacyManager.buildAuditRecord()`

### Integration Points

**Integration: SDK Configuration & Initialization**
- Interaction Type: Extends
- Changes Required: Add `privacy` configuration block; initialize `PrivacyManager` first.
- Impact Assessment: High (touches init order and gating defaults)
- Backward Compatibility: Additive; default behavior remains collecting if `privacy.consent_mode: 'optional'`, otherwise gated.

**Integration: Continuous Authentication & Event Modes**
- Interaction Type: Depends on
- Changes Required: Transport/send loops must check consent state before queueing/transmitting.
- Impact Assessment: Medium
- Backward Compatibility: Behavior changes only if consent is required/denied.

**Integration: Keyboard Behavioral Biometrics**
- Interaction Type: Modifies
- Changes Required: Suppress capture inside sensitive elements and when consent denied.
- Impact Assessment: High
- Backward Compatibility: Improves privacy; may reduce data volume in sensitive forms.

**Integration: Mouse/Gesture Behavioral Biometrics**
- Interaction Type: Modifies
- Changes Required: Suppress capture inside redacted elements/routes; gate by consent.
- Impact Assessment: Medium
- Backward Compatibility: Same as above.

**Integration: Device Fingerprinting**
- Interaction Type: Modifies
- Changes Required: Respect collection tier; avoid invasive/permissioned APIs; gate by consent.
- Impact Assessment: High
- Backward Compatibility: May change signal set depending on tier.

**Integration: Network Fingerprinting**
- Interaction Type: Modifies
- Changes Required: Respect collection tier; gate by consent; include privacy signals.
- Impact Assessment: Medium
- Backward Compatibility: Additive.

---

## Edge Cases & Error Scenarios

1. **Consent required but never set**
   - Behavior: Collect nothing; SDK remains initialized but idle.
   - Developer signal: `kbio.getDiagnostics()` indicates "consent_state=unknown".
2. **Consent flips from granted to denied mid-session**
   - Behavior: Stop collectors immediately; flush is blocked; queued payloads are deleted by default (configurable).
3. **Storage blocked (Safari private mode, strict settings)**
- Behavior: Consent state stored in-memory only; on refresh consent returns to unknown.
4. **Customer mistakenly calls `optIn` while `privacy.consent_mode='required'` but user denied in CMP**
   - Behavior: SDK honors the app's call but emits a warning diagnostic event (customer policy decision).
5. **Redaction selector matches large parts of the DOM**
   - Behavior: Collectors should avoid expensive DOM traversal; suppression should be O(1) per event using element ancestry checks.

---

## Test Cases

### Unit Tests

**Test: Consent gating blocks capture**
- Given: privacy.consent_mode=required, consent=unknown
- When: keyboard event occurs
- Then: no event is added to buffers; suppression counters unchanged

**Test: Sensitive input suppresses capture**
- Given: consent=granted
- When: event target is `input[type=password]`
- Then: event dropped; suppression counter increments

**Test: DNT/GPC respected**
- Given: privacy.respect_privacy_signals=true and DNT=true
- When: init runs
- Then: consent treated as denied (unless overridden); collectors idle

### Integration Tests

**Test: optOut clears local identifiers**
- Given: device id persisted + queued payloads exist
- When: `kbio.optOut()` called
- Then: device id cleared, session reset, queue cleared, collectors stopped

**Test: Consent change starts collectors without reload**
- Given: consent unknown
- When: setConsent(granted)
- Then: collectors start; next flush sends payload with privacy audit record

**Test: Multi-tab consent propagation**
- Given: two tabs open with the SDK initialized
- When: consent is granted in one tab (and storage is available)
- Then: the other tab observes updated consent state within a short interval (or on next init) without collecting while consent is unknown

### E2E Tests

**Test: GDPR flow (required consent)**
- Given: CMP shows consent banner; kbio initialized early
- When: user denies -> later grants
- Then: before grant no payloads; after grant payloads include consent metadata and start time aligns with grant time

**Test: URL query stripping**
- Given: page URL contains `?email=user@example.com`
- When: payload is built
- Then: `context.page.url` excludes query by default; only allowlisted keys are present if configured

---

## Security, Privacy, and Compliance Notes

- No keystroke contents ever collected (PRD requirement).
- Default redaction/suppression is conservative; customers can only relax via explicit opt-in config.
- Audit record is designed to be non-sensitive and safe to log.

---

## Performance Considerations

- Suppression checks must be cheap (no querySelector per event).
- Consent gating must be O(1) per event.
- Added payload overhead should remain small (< 1KB per payload).

---

## Monitoring & Observability

- Diagnostics expose consent state, privacy signals, suppression counters, and tier.
- Optional "privacy audit events" can be logged locally (debug mode) without leaking sensitive data.
