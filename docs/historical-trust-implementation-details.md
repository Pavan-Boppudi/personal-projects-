# Historical Trust Implementation (Detailed)

**Status:** Draft  
**Owner:** kbio Engineering Team  
**Created:** 2026-02-01  
**Last Updated:** 2026-02-01

---

## Purpose

This document explains how the historical trust feature is implemented in the backend:
- data sources
- user meta storage format
- rule evaluation flow
- scoring and penalties
- persistence

It is the technical companion to `features/historical-trust-rules.md`.

---

## Entry Point

**Endpoint**
- `POST /v1/trust/historical`

**Router**
- `backend/api/features/_31_historical_trust/_00_router.py`

**Service**
- `backend/api/features/_31_historical_trust/_02_service.py`

---

## Data Sources (Extraction)

The service attempts to populate session context in this order:

1) **Explicit request fields**
   - `device_id`, `ip`, `asn`, `timezone`, `user_agent`, `ua_ch_platform`
   - `network_fingerprint`, `geo` (lat/lon/accuracy)

2) **Telemetry batch payload**
   - `context.user_agent`
   - `context.timezone`
   - `telemetry.device.signals.*`
   - `telemetry.network.*`

3) **Latest location_alpha for device_client_id**
   - IP address (`location_ip.address`)
   - Geo (coords from `location_extracted` or `location_ip.geo`)
   - ASN/ISP if present in `location_ip.geo`

4) **HTTP request IP**
   - Used if IP is still missing

The final session context is assembled into a single object passed to the rule engine:

```json
{
  "session_id": "sess-123",
  "device_id": "dev_...",
  "ip": "203.0.113.10",
  "asn": "AS1234",
  "isp": "ExampleISP",
  "timezone": "America/Los_Angeles",
  "user_agent": "Mozilla/5.0 ...",
  "ua_ch_platform": "macOS",
  "network_fingerprint": "wifi|4g|10.2|60|False",
  "geo": { "lat": 37.7749, "lon": -122.4194, "accuracy": 32 },
  "event_timestamp_ms": 1738420800000
}
```

---

## User Meta Storage

The `user_meta` table stores one JSON document per `meta_key`.

### Keys Used

- `device_ids`
- `ips`
- `locations`
- `asns`
- `timezones`
- `ua_families`
- `network_profiles`
- `device_ip_pairs`
- `device_asn_pairs`
- `device_tz_pairs`
- `device_ua_pairs`
- `login_hours`
- `geo_history`
- `asn_history`
- `ua_history`
- `isps`

### Canonical JSON Shapes

**Map-style meta (most keys):**
```json
{
  "items": {
    "<key>": {
      "seen": 6,
      "success": 5,
      "fail": 1,
      "first_seen": "2026-02-01T12:00:00Z",
      "last_seen": "2026-02-01T13:40:00Z",
      "last_success": "2026-02-01T13:40:00Z",
      "last_fail": "2026-02-01T12:10:00Z"
    }
  },
  "updated_at": "2026-02-01T13:40:00Z"
}
```

**Locations (adds centroid):**
```json
{
  "items": {
    "37.77,-122.42": {
      "seen": 4,
      "success": 4,
      "lat": 37.7749,
      "lon": -122.4194,
      "first_seen": "...",
      "last_seen": "..."
    }
  },
  "centroid": { "lat": 37.77, "lon": -122.42, "count": 4, "last_seen": "..." },
  "updated_at": "..."
}
```

**Login hours:**
```json
{
  "hour_counts": [0, 1, 0, 0, 0, 4, ...],
  "updated_at": "..."
}
```

**Recent-history keys:**
- `geo_history`, `asn_history`, `ua_history`
- Store `entries[]` arrays capped to a small size (5-10).

---

## Rule Evaluation Flow

**Implementation:** `backend/api/features/_31_historical_trust/_03_scoring.py`

All rules listed in `features/historical-trust-rules.md` are implemented:
- TRUST-01 through TRUST-25

### Key Functions

- `_known_entry(...)`  
  Checks if a key exists in history with min sessions and within TTL.

- `_known_location(...)`  
  Checks geo distance to the historical centroid within radius.

- `_geo_leap_and_velocity(...)`  
  Computes distance + time delta vs last geo entry.

- `_timezone_drift(...)`  
  Uses `zoneinfo.ZoneInfo` to compare offsets.

- `_ua_major_jump(...)`  
  Checks recent UA history for version jumps >2.

- `_login_hour_consistency(...)` and `_login_hour_outlier(...)`  
  Uses standard deviation and dominant hour bucket.

---

## Scoring and Penalties

### Grouped Scores

Each rule maps to a group (device/ip/location/asn/network/timezone/ua/hour).  
Group scores are the average of rule scores in that group.

### Raw Score

```text
score_raw = sum(group_score[g] * group_weight[g])
```

### Penalties

Penalties are applied after raw score:
- New device / new IP
- Geo leap or high travel velocity
- Timezone drift
- UA major version jump
- ASN switch
- Login hour outlier
- Device drift score

```text
trust_score = 100 * clamp(score_raw - penalties, 0, 1)
```

Confidence is reduced when history is short or key signals are missing.

---

## User Meta Updates

After scoring, `user_meta` is updated:

- Map entries increment `seen`, `success`, `fail`
- `first_seen`/`last_seen` timestamps updated
- Caps enforced on trusted IP/device lists
- Location centroid updated on non-fail events
- Recent-history lists appended and trimmed
- Login hour bucket incremented

All updates are done in `_update_user_meta(...)` in:
`backend/api/features/_31_historical_trust/_02_service.py`

---

## Persistence

The final trust result is persisted in:
- `historical_trust_scores`

Fields stored:
- session_id, device_id, ip, asn
- trust score, confidence
- rule_flags_json, components_json
- org/workspace/user ids

---

## Tests

Basic rule tests:
- `backend/api/features/_31_historical_trust/tests/test_scoring.py`

---

## Files

- `backend/api/features/_31_historical_trust/_00_router.py`
- `backend/api/features/_31_historical_trust/_01_schemas.py`
- `backend/api/features/_31_historical_trust/_02_service.py`
- `backend/api/features/_31_historical_trust/_03_scoring.py`
- `backend/api/db/models/_30_user_meta.py`
- `backend/api/db/models/_31_historical_trust_score.py`
