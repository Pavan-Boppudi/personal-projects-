# Historical Trust Implementation Notes

**Status:** Draft  
**Owner:** kbio Engineering Team  
**Created:** 2026-02-01  
**Last Updated:** 2026-02-01

---

## Overview

This document summarizes the historical trust implementation added to the backend and demo UI.
The feature stores per-user historical metadata (devices, IPs, locations, etc.) and produces
explainable trust scores based on rule flags described in `features/historical-trust-rules.md`.

---

## What Was Added

### 1) Database Models

**User metadata storage**
- Table: `user_meta`
- Purpose: per-user key/value JSON records for historical trust signals
- Model: `backend/api/db/models/_30_user_meta.py`

**Historical trust scores**
- Table: `historical_trust_scores`
- Purpose: persisted trust outcomes (score + rule flags)
- Model: `backend/api/db/models/_31_historical_trust_score.py`

Relationships were wired to org/workspace/user in:
- `backend/api/db/models/_10_org.py`
- `backend/api/db/models/_11_workspace.py`
- `backend/api/db/models/_14_user.py`
- `backend/api/db/models/__init__.py`

### 2) Historical Trust Feature

Feature folder:
- `backend/api/features/_31_historical_trust`

Files:
- `_00_router.py` → `POST /v1/trust/historical`
- `_01_schemas.py` → request/response models
- `_02_service.py` → evaluation + user_meta updates + persistence
- `_03_scoring.py` → rule engine and scoring model

Router is registered in:
- `backend/api/api/_00_v1_router.py`

### 3) Demo UI

Bot detection demo page now includes:
- Historical trust API example payload/response
- Full trust rule list with details

File:
- `demo-nextjs/app/bot-detection/page.tsx`

---

## API

### Endpoint
`POST /v1/trust/historical`

### Request (core fields)
```json
{
  "session_id": "sess-123",
  "org_id": 10,
  "workspace_id": 22,
  "user_id": 44,
  "session_pulse": 4
}
```

Optional fields (if available):
- `device_id`, `ip`, `asn`, `timezone`, `user_agent`, `ua_ch_platform`
- `network_fingerprint`
- `geo` (lat/lon/accuracy)
- `event_timestamp_ms`
- `outcome` (`success` | `fail` | `unknown`)

### Response (example)
```json
{
  "status": "ok",
  "trust_score": 78.4,
  "confidence": 0.92,
  "rule_flags": { "TRUST-01": { "flag": true } },
  "components": { "rules_triggered": 6 }
}
```

---

## Data Model Details

### `user_meta`

Each row is keyed by `(org_id, workspace_id, user_id, meta_key)` with JSON `meta_value`.

Common `meta_key` entries:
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

**General JSON shape (most keys)**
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

**Locations (adds centroid and per-location lat/lon)**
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

**Login hours**
```json
{
  "hour_counts": [0, 1, 0, 0, 0, 4, ...],
  "updated_at": "..."
}
```

**Recent history keys**
- `geo_history`, `asn_history`, `ua_history` keep short `entries[]` arrays for time-based rules.

### `historical_trust_scores`

Schema mirrors `features/historical-trust-rules.md`:
- `session_id`, `device_id`, `ip`, `asn`
- `score`, `confidence`
- `rule_flags_json`, `components_json`
- `org_id`, `workspace_id`, `user_id`, `created_at`

---

## Rule Coverage

All rules listed in `features/historical-trust-rules.md` are implemented in
`backend/api/features/_31_historical_trust/_03_scoring.py`:

- TRUST-01..TRUST-25
- Includes geo leap / velocity checks, timezone drift, UA major jump, login hour patterns,
  device+ip/asn/tz/ua pair tracking, and network profile matching.

Penalties are applied for new device/IP, geo leap, high velocity, timezone drift, UA major jump,
ASN switches, hour outliers, and device drift.

---

## Ingestion / Extraction Flow

The service extracts missing context from available telemetry:

- **Device/User Agent/Timezone**: from `telemetry.device.signals`
- **Network fingerprint**: from `telemetry.network` or generated from connection signals
- **Location/IP/ASN**: from latest `location_alpha` for the device_client_id
- **Fallback IP**: from the HTTP request if available

User history is read from `user_meta`, then updated with the current event after scoring.

---

## Demo Updates

The bot detection demo page now includes:
- Trust scoring endpoint example
- Full trust rule list
- Updated description to include historical trust

File: `demo-nextjs/app/bot-detection/page.tsx`

---

## Tests

Added basic rule tests in:
- `backend/api/features/_31_historical_trust/tests/test_scoring.py`

---

## Migration Note

The new tables require a migration in your DB migration system:
- `user_meta`
- `historical_trust_scores`

No migration file is included in this repo yet.

---

## Files Touched (Reference)

Backend models:
- `backend/api/db/models/_30_user_meta.py`
- `backend/api/db/models/_31_historical_trust_score.py`
- `backend/api/db/models/_10_org.py`
- `backend/api/db/models/_11_workspace.py`
- `backend/api/db/models/_14_user.py`
- `backend/api/db/models/__init__.py`

Backend feature:
- `backend/api/features/_31_historical_trust/_00_router.py`
- `backend/api/features/_31_historical_trust/_01_schemas.py`
- `backend/api/features/_31_historical_trust/_02_service.py`
- `backend/api/features/_31_historical_trust/_03_scoring.py`

Demo:
- `demo-nextjs/app/bot-detection/page.tsx`
