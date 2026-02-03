# Bot Detection: Device + Network Fingerprinting

**Status:** Draft
**Priority:** Critical
**Owner:** kbio Engineering Team
**Created:** 2026-02-01
**Last Updated:** 2026-02-01

---

## Overview

### Summary
End-to-end bot detection system that combines device fingerprinting, network telemetry, and request metadata to detect headless browsers, cloud servers, and automation at scale. Produces an explainable bot risk score with rule-based flags and model-based scoring.

### Problem Statement
Attackers use headless browsers, cloud servers, and automation frameworks to bypass authentication and create fraudulent sessions. We need a deterministic, privacy-safe detection pipeline that uses device and network telemetry to identify anomalous environments and automation with high precision.

### Goals
- Detect headless/automated browsers and scripted inputs using device signals.
- Detect cloud/server environments and suspicious network patterns.
- Combine device/network signals into a calibrated bot risk score.
- Maintain explainable rule flags for audit and tuning.
- Support real-time decisions (< 50 ms end-to-end scoring).

### Non-Goals
- Client-side detection or blocking.
- Collecting sensitive user content.
- Evading or exploiting client security controls.

---

## User Stories

### Primary User Story
**As a** security engineer,
**I want** a bot risk score based on device and network fingerprints,
**So that** I can block or step-up suspicious sessions in real time.

### Additional User Stories
1. **As a** fraud analyst,
   **I want** rule-level explanations,
   **So that** I can audit and tune bot detection thresholds.

2. **As a** backend engineer,
   **I want** a single scoring endpoint,
   **So that** downstream systems can request a bot score consistently.

---

## Functional Requirements

### Core Functionality
1. **Ingest** device telemetry (`device_alpha`), network telemetry (`network_alpha`), and request metadata (IP, ASN, UA).
2. **Normalize** signals (cap outliers, bucketize granular values, hash categorical values).
3. **Evaluate rules** for headless/automation, cloud/server environments, and anomalous combinations.
4. **Compute** a bot risk score from rule flags and model outputs.
5. **Persist** scores and rule flags for audit and monitoring.

### User Flow
1. SDK sends device + network telemetry.
2. Backend stores payloads and triggers bot evaluation.
3. Rule engine evaluates device and network anomalies.
4. Model scoring (optional) refines the risk score.
5. Final score and rule flags are persisted and returned.

### Acceptance Criteria
- [ ] Bot detection runs when device or network telemetry is present.
- [ ] Rule flags are persisted with every bot score.
- [ ] Score is normalized to 0-100.
- [ ] Real-time scoring P95 <= 50 ms.
- [ ] No PII, DOM content, or raw text is stored.

---

## Technical Implementation

### Architecture Overview
- **Ingestion:** device_alpha and network_alpha stored per session.
- **Preprocessing:** normalization and feature extraction.
- **Rule Engine:** deterministic rules for headless, cloud, and anomaly signals.
- **Scoring:** weighted sum of rule groups + optional ML calibration.
- **Persistence:** store scores and rule flags in SQL.

### Signals Used
- **Device telemetry:** WebGL renderer/vendor, pixel imperfection stats, screen/viewport, CPU/memory, locale/languages, display preferences, API availability, webdriver flag.
- **UA-CH metadata:** mobile flag, platform, platform version, architecture, model (if available).
- **Capability flags:** localStorage/indexedDB/cookies, WebGL/canvas/audio availability, pointer/touch availability.
- **Network telemetry:** connection type/effective type, RTT, downlink, save-data, endpoint RTT, resource timing summaries, WebRTC availability.
- **Request metadata:** IP, ASN, geo, UA/UA-CH, TLS fingerprint (if available on server).

---

## Bot Detection Rules

### A) Headless / Automation Indicators
- `navigator.webdriver == true` => **strong headless flag**.
- WebGL renderer in known software lists (e.g., SwiftShader, llvmpipe) => **high risk**.
- Extremely low plugin/mimeType counts with otherwise desktop UA => **moderate risk**.
- Missing or blocked WebGL + audio + pixel probes in combination => **moderate risk**.
- UA/UA-CH mismatch (e.g., UA says Windows, UA-CH says Android) => **high risk**.
- Untrusted event rate > threshold in telemetry => **high risk**.

### B) Cloud / Datacenter Indicators
- ASN belongs to hosting/cloud provider (AWS/GCP/Azure/OCI/DigitalOcean/etc.).
- Reverse DNS or geo mismatch inconsistent with claimed locale/timezone.
- High device_id churn per IP or per ASN.
- Many distinct accounts from same IP within short window.
- Low entropy device vectors reused across multiple accounts (farm signature).

### C) Network Anomalies
- Endpoint RTT very low with high reported connection RTT (or vice versa) => **suspicious**.
- Effective type unknown with unusually stable low latency across sessions => **suspicious**.
- Sudden IP/ASN changes within a single session => **high risk**.
- Repeated identical network telemetry profiles across unrelated accounts => **suspicious**.

### D) Device Drift / Inconsistency
- Stable device signals change abruptly within short time window (GPU renderer, screen size, CPU cores).
- Device vector distance > drift threshold vs 7d/30d baseline.
- Locale/timezone conflict with IP geo for multiple sessions.

### E) Cross-Signal Impossibilities
- Mobile UA + no touch support + desktop-only GPU profile.
- Desktop UA + touch-only input events + mobile-only screen metrics.
- Reported screen size inconsistent with viewport + DPR bounds.

### F) Capability + Locale Integrity
- Headless or automation tokens in UA.
- UA-CH mobile flag conflicts with UA or screen class.
- Platform family mismatch across UA / UA-CH / navigator.platform.
- Missing or empty language list for active sessions.
- Storage + graphics + audio stacks all disabled (hardened/automation).

### G) Network Timing Integrity
- Resource timing summaries are zeroed or implausibly low across many samples.

### Rule Catalog (Explicit with Default Thresholds)
Defaults are **initial** and must be tuned per org/traffic mix.

**Threshold Defaults (initial)**
- `MIN_EVENTS = 40`
- `UNTRUSTED_RATE_MAX = 0.02`
- `RENDERER_SOFTWARE_LIST = ["SwiftShader", "llvmpipe", "Software Rasterizer", "Mesa"]`
- `MISSING_PROBES_MAX = 2` (WebGL/audio/pixel)
- `DEVICE_CHURN_IP_10M = 5` (unique device_ids per IP in 10 min)
- `ACCOUNT_CHURN_IP_10M = 8` (unique accounts per IP in 10 min)
- `DRIFT_DISTANCE_HIGH = 0.35` (cosine distance)
- `DRIFT_DISTANCE_MED = 0.20` (cosine distance)
- `TIMEZONE_GEO_DIFF_HRS = 3`
- `RTT_MISMATCH_MS = 200` and `RTT_MISMATCH_RATIO = 3.0`
- `LOW_LATENCY_RTT_MS = 40`
- `LOW_VARIANCE_CV = 0.05`
- `VIEWPORT_SCREEN_RATIO_MAX = 1.2`
- `LOW_ENTROPY_DEVICE_HASH_REUSE = 3` (accounts sharing same hash in 24h)
- `HEADLESS_UA_TOKENS = ["HeadlessChrome", "PhantomJS", "SlimerJS", "Puppeteer", "Playwright", "Selenium", "Electron"]`
- `LANGUAGES_MIN = 1`
- `MOBILE_SCREEN_WIDTH_MIN = 1024` (CSS px)
- `MOBILE_PIXEL_RATIO_MAX = 1.15`
- `RESOURCE_TIMING_MIN_COUNT = 10`
- `RESOURCE_TIMING_ZERO_MAX_MS = 1`

**Rules**
1. **BOT-01 WebDriver Flag**: `navigator.webdriver == true` => high risk.
2. **BOT-02 Software Renderer**: WebGL renderer contains any `RENDERER_SOFTWARE_LIST`.
3. **BOT-03 UA vs UA-CH Mismatch**: UA OS family != UA-CH platform.
4. **BOT-04 Missing Probes Combo**: missing_count(WebGL/audio/pixel) > `MISSING_PROBES_MAX`.
5. **BOT-05 Untrusted Event Rate**: untrusted_rate > `UNTRUSTED_RATE_MAX` (if events >= `MIN_EVENTS`).
6. **BOT-06 Plugin/MT Low Count**: plugins_length == 0 AND mime_types_length == 0 AND desktop UA.
7. **BOT-07 Cloud ASN**: ASN in cloud/provider list => high risk.
8. **BOT-08 IP Geo vs TZ Mismatch**: |geo_offset - tz_offset| > `TIMEZONE_GEO_DIFF_HRS`.
9. **BOT-09 Device Churn per IP**: device_ids per IP per 10m > `DEVICE_CHURN_IP_10M`.
10. **BOT-10 Account Churn per IP**: accounts per IP per 10m > `ACCOUNT_CHURN_IP_10M`.
11. **BOT-11 Low-Entropy Device Reuse**: identical device hash across > `LOW_ENTROPY_DEVICE_HASH_REUSE` accounts/24h.
12. **BOT-12 RTT Mismatch**: |endpoint_rtt - connection_rtt| > `RTT_MISMATCH_MS` AND ratio > `RTT_MISMATCH_RATIO`.
13. **BOT-13 Low-Latency Stability**: endpoint_rtt < `LOW_LATENCY_RTT_MS` AND rtt CV < `LOW_VARIANCE_CV` across 5 sessions.
14. **BOT-14 IP/ASN Change In-Session**: >1 unique IP or ASN within a single session.
15. **BOT-15 Device Drift High**: device vector distance > `DRIFT_DISTANCE_HIGH`.
16. **BOT-16 Device Drift Medium**: device vector distance > `DRIFT_DISTANCE_MED` for 2 consecutive sessions.
17. **BOT-17 Screen/Viewport Impossible**: viewport > screen * `VIEWPORT_SCREEN_RATIO_MAX`.
18. **BOT-18 Mobile UA + No Touch**: mobile UA and touch capability false.
19. **BOT-19 Desktop UA + Touch-Only Inputs**: desktop UA with only touch events and no mouse/keyboard.
20. **BOT-20 Network Profile Clone**: identical network telemetry fingerprint reused across >3 accounts/24h.
21. **BOT-21 Headless UA Token**: UA contains any `HEADLESS_UA_TOKENS`.
22. **BOT-22 UA-CH Mobile Mismatch**: UA-CH mobile != UA mobile inference.
23. **BOT-23 Platform Mismatch**: navigator.platform/UA-CH platform OS != UA OS family.
24. **BOT-24 Locale/Languages Missing**: languages_count < `LANGUAGES_MIN`, primary language missing, or language list inconsistent.
25. **BOT-25 Storage APIs Disabled**: localStorage + indexedDB + cookies all disabled.
26. **BOT-26 Graphics/Audio Stack Disabled**: WebGL + canvas + WebAudio all unavailable.
27. **BOT-27 Mobile UA + Desktop Screen**: mobile UA with screen width >= `MOBILE_SCREEN_WIDTH_MIN` and low DPR.
28. **BOT-28 Resource Timing Zeroed**: resource timing p50s <= `RESOURCE_TIMING_ZERO_MAX_MS` with count >= `RESOURCE_TIMING_MIN_COUNT`.

---

## Scoring Model

### Rule Group Weights
- **Headless/automation:** 0.40
- **Cloud/datacenter:** 0.25
- **Network anomalies:** 0.20
- **Device drift/inconsistency:** 0.15

### Score Calculation
```text
score_raw = w_h*headless_score + w_c*cloud_score + w_n*network_score + w_d*drift_score
bot_score = 100 * sigmoid((score_raw - threshold) / scale)
```

### Risk Bands
- **0-39:** Low risk
- **40-69:** Medium risk (monitor/step-up)
- **70-100:** High risk (block or challenge)

---

## Data Model
```
Table: bot_detection_scores
- id (int, pk)
- org_id (int)
- workspace_id (int)
- user_id (int | null)
- session_id (str)
- device_id (str | null)
- ip (str | null)
- asn (str | null)
- score (float)
- confidence (float)
- rule_flags_json (json)
- components_json (json)
- created_at (ts)
```

---

## API Changes
```
POST /v1/bot-detection/evaluate
- Input: { session_id, device_id?, org_id, workspace_id }
- Output: { score, confidence, rule_flags, components }
```

---

## Edge Cases & Error Scenarios

### Edge Cases
1. **Telemetry missing**
   - **Scenario:** only device or only network signals available.
   - **Behavior:** compute score using available signals and reduce confidence.

2. **Privacy-restricted browsers**
   - **Scenario:** WebGL/audio/pixel blocked.
   - **Behavior:** reduce reliance on blocked signals; use network and metadata more heavily.

3. **Corporate VPN**
   - **Scenario:** ASN appears as data center but device signals are stable.
   - **Behavior:** reduce cloud score weight if device consistency is high.

### Error Scenarios
1. **IP intelligence unavailable**
   - **Trigger:** ASN lookup failure.
   - **Behavior:** skip cloud rules; reduce confidence.

2. **Rule engine failure**
   - **Trigger:** configuration or parsing error.
   - **Behavior:** fail closed to model-only scoring or return low-confidence score.

---

## Test Cases

### Unit Tests
- [ ] Webdriver flag triggers headless rule.
- [ ] WebGL software renderer triggers headless rule.
- [ ] ASN cloud provider triggers cloud rule.
- [ ] IP/geo vs timezone mismatch triggers inconsistency rule.

### Integration Tests
- [ ] device_alpha + network_alpha -> bot score pipeline.
- [ ] Score contains rule_flags and components.
- [ ] Missing telemetry reduces confidence.

### Performance Tests
- [ ] Scoring P95 <= 50 ms.

---

## Security & Privacy

- No raw DOM content or user inputs stored.
- Device and network telemetry remain metadata-only.
- Rule flags stored for audit; avoid storing full IP when not required.

---

## Monitoring & Observability

### Metrics
- Bot score distribution by org/workspace
- Rule trigger rates by category
- False positive rate (via feedback loop)

### Alerts
- High bot score rate spikes by org
- Rule engine errors > 1% over 5 minutes

---

## Rollout Plan

### Phases
1. **Phase 1:** Shadow mode scoring and audit logging.
2. **Phase 2:** Enable challenges for high-risk sessions.
3. **Phase 3:** Enforcement with org-specific thresholds.

---

## Open Questions

- [ ] What are the initial thresholds for each rule group?
- [ ] Which ASN intelligence source is preferred?
- [ ] Do we need TLS fingerprinting (JA3/JA4) in v1?

---

## References

- `docs/device-telemetry-signal-catalog.md`
- `docs/device-telemetry-matching.md`
- `docs/network-telemetry-signal-catalog.md`
- `docs/network-telemetry-web-sdk.md`
- `docs/device-telemetry-hardware-signals.md`
