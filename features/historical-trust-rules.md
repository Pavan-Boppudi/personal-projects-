# Historical Trust Rules (Device, Location, IP)

**Status:** Draft
**Priority:** High
**Owner:** kbio Engineering Team
**Created:** 2026-02-01
**Last Updated:** 2026-02-01

---

## Overview

### Summary
Historical trust rules determine whether a session is using a previously trusted device, location, or IP. These rules provide a fast, explainable trust signal that can lower risk for known-good contexts or raise risk for novel contexts.

### Problem Statement
Behavioral and device/network scores are more reliable when combined with historical trust signals (e.g., known device, known IP, known geo). We need deterministic rules that classify sessions as trusted, partially trusted, or untrusted based on prior history.

### Goals
- Provide explicit rules for trusted device, trusted location, trusted IP, and trusted network.
- Support both positive trust (known) and novelty detection (unknown/new).
- Produce a trust score and rule flags for audit.
- Run in realtime with minimal dependencies.

### Non-Goals
- Automatic allow-listing without minimum history or explicit policy.
- Collection of sensitive PII beyond required identifiers.

---

## User Stories

### Primary User Story
**As a** security engineer,
**I want** historical trust rules,
**So that** I can reduce friction for known-good users and increase scrutiny for novel contexts.

---

## Functional Requirements

### Core Functionality
1. **Ingest** session identity (user_id, device_id, ip, geo, asn, user_agent).
2. **Fetch** historical trust context for user/org.
3. **Evaluate** trust rules for device, location, IP, and network.
4. **Compute** a trust score (0-100) with rule flags.
5. **Persist** trust outcomes for audit and monitoring.

### Acceptance Criteria
- [ ] Rules determine trusted vs untrusted device and IP based on history.
- [ ] Location trust accounts for normal travel (timezone/geo radius).
- [ ] Trust score is normalized 0-100.
- [ ] Rule flags are stored with every trust score.

---

## Rule Inputs
- **User history:** known devices, IPs, locations, ASN list, last_seen timestamps.
- **Session context:** current device_id, IP, geo (lat/lon), ASN, timezone, UA/UA-CH.
- **Policy config:** minimum history, cooldown periods, and thresholds.

---

## Historical Trust Rules (Explicit)

### Threshold Defaults (initial)
- `MIN_HISTORY_DAYS = 7`
- `MIN_SESSIONS_TRUST = 3`
- `TRUST_IP_TTL_DAYS = 30`
- `TRUST_DEVICE_TTL_DAYS = 90`
- `TRUST_GEO_RADIUS_KM = 80`
- `TRUST_ASN_TTL_DAYS = 60`
- `TRUST_TZ_TTL_DAYS = 90`
- `TRUST_UA_TTL_DAYS = 45`
- `TRUST_HOUR_STD_MAX = 3` (hours; login hour stability)
- `TRUST_TZ_DIFF_HRS = 2`
- `TRUSTED_IPS_MAX = 10` (per user)
- `TRUSTED_DEVICES_MAX = 5` (per user)
- `NEW_IP_RISK_BONUS = 10`
- `NEW_DEVICE_RISK_BONUS = 15`

### Rules
1. **TRUST-01 Known Device**: device_id seen >= `MIN_SESSIONS_TRUST` within `TRUST_DEVICE_TTL_DAYS`.
2. **TRUST-02 Known IP**: IP seen >= `MIN_SESSIONS_TRUST` within `TRUST_IP_TTL_DAYS`.
3. **TRUST-03 Known ASN**: ASN seen within `TRUST_ASN_TTL_DAYS`.
4. **TRUST-04 Known Location**: geo within `TRUST_GEO_RADIUS_KM` of historical centroid.
5. **TRUST-05 Known Device + IP Pair**: device_id + IP pair seen before.
6. **TRUST-06 Known Device + ASN Pair**: device_id + ASN pair seen before.
7. **TRUST-07 Stable Timezone**: timezone matches historical dominant timezone.
8. **TRUST-08 New Device**: device_id never seen before (apply `NEW_DEVICE_RISK_BONUS`).
9. **TRUST-09 New IP**: IP never seen before (apply `NEW_IP_RISK_BONUS`).
10. **TRUST-10 Geo Leap**: distance from last trusted geo > 500 km in < 1 hour.
11. **TRUST-11 Velocity Check**: impossible travel speed > 900 km/h between sessions.
12. **TRUST-12 Trusted IP Cap**: if trusted IP list > `TRUSTED_IPS_MAX`, demote oldest.
13. **TRUST-13 Trusted Device Cap**: if trusted devices > `TRUSTED_DEVICES_MAX`, demote oldest.
14. **TRUST-14 Device Drift**: device drift score > high threshold reduces trust.
15. **TRUST-15 Known Network Profile**: network telemetry fingerprint seen before.
16. **TRUST-16 Known Timezone**: timezone seen >= `MIN_SESSIONS_TRUST` within `TRUST_TZ_TTL_DAYS`.
17. **TRUST-17 Timezone Drift**: |current_tz_offset - dominant_tz_offset| > `TRUST_TZ_DIFF_HRS` reduces trust.
18. **TRUST-18 Known UA Family**: UA/UA-CH browser family seen within `TRUST_UA_TTL_DAYS`.
19. **TRUST-19 UA Major Version Jump**: UA major version jumps by >2 within 24h reduces trust.
20. **TRUST-20 Login Hour Consistency**: login hour std dev <= `TRUST_HOUR_STD_MAX` increases trust.
21. **TRUST-21 Login Hour Outlier**: login hour deviates > 6 hours from dominant bucket reduces trust.
22. **TRUST-22 Known ISP/Carrier**: ISP/carrier seen within `TRUST_ASN_TTL_DAYS` increases trust.
23. **TRUST-23 ASN Switch**: ASN changes twice within 24h reduces trust (if no travel).
24. **TRUST-24 Known Device+TZ Pair**: device_id + timezone pair seen before increases trust.
25. **TRUST-25 Known Device+UA Pair**: device_id + UA family pair seen before increases trust.

---

## Scoring Model

### Trust Score Calculation
```text
trust_raw = w_d*device_trust + w_i*ip_trust + w_l*location_trust + w_a*asn_trust + w_n*network_trust + w_tz*timezone_trust + w_ua*ua_trust + w_h*hour_trust
trust_score = 100 * clamp(trust_raw - risk_penalties, 0, 1)
```

### Risk Penalties
- New device or IP adds risk penalties.
- High device drift reduces trust.
- Geo leap / impossible travel adds penalty.

---

## Data Model
```
Table: historical_trust_scores
- id (int, pk)
- org_id (int)
- workspace_id (int)
- user_id (int)
- session_id (str)
- device_id (str | null)
- ip (str | null)
- asn (str | null)
- score (float)
- rule_flags_json (json)
- components_json (json)
- created_at (ts)
```

---

## API
```
POST /v1/trust/historical
- Input: { session_id, org_id, workspace_id }
- Output: { trust_score, rule_flags, components }
```

---

## Edge Cases
- **No history:** return low-confidence trust score.
- **Shared IPs:** avoid full trust based solely on IP.
- **Travel:** allow gradual location change within a time window.

---

## Monitoring & Observability

- Trust score distribution by org/workspace
- Rate of new device/IP events
- False positive rates from downstream outcomes

---

## References

- `features/device-vectorization-and-drift-scoring.md`
- `docs/device-telemetry-signal-catalog.md`
- `docs/network-telemetry-signal-catalog.md`
