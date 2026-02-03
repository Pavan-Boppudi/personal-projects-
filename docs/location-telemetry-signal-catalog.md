# Location Telemetry Signal Catalog

**Status:** Draft  
**Owner:** KBio Engineering Team  
**Last Updated:** 2026-02-01

This catalog lists every signal the Web SDK can collect for **location_alpha**, explains what each signal represents, how stable it is, and why it matters. Location data is **permissioned** and can change frequently.

Signal stability bands:

- **Stable**: rarely changes.
- **Semi-stable**: changes with environment, settings, or updates.
- **Volatile**: can change per session or per page load.
- **Permissioned**: only available after user approval.

---

## Default behavior

- Location prompts on init by default (`locationTelemetry.permissionMode = "on_init"`).
- If the user denies or dismisses, `location_extracted.status` is `no_permission`.

## 1) location_extracted (browser geolocation)

| Signal | Description | Stability | Usefulness |
|---|---|---|---|
| `status` | `ok`, `no_permission`, `unavailable`, `timeout`, `error` | Volatile | Explains why location did/did not resolve |
| `detail` | `permission_required`, `permission_denied`, `unavailable` | Volatile | More granular reason when `status` is `no_permission` |
| `permission_state` | Permissions API state (`granted`, `prompt`, `denied`) | Semi-stable | Tracks permission gating |
| `coords.latitude/longitude` | Geolocation coordinates | Volatile | Strong geo anchor for fraud/risk (permissioned) |
| `coords.accuracy` | Accuracy radius in meters | Volatile | Confidence of the reading |
| `coords.altitude/altitude_accuracy` | Altitude + accuracy | Volatile | Additional geo signal (often null) |
| `coords.heading/speed` | Movement vector | Volatile | Movement anomalies (often null) |
| `timestamp` | Browser-reported timestamp | Volatile | Timing for correlation |

Notes:
- These values are **permissioned** and may be coarse or withheld by browsers.
- When permission is not granted, `status` is set to `no_permission`.
- When permission is not prompted (manual mode), `status` becomes `permission_required`.

---

## 2) location_ip (server-enriched)

| Signal | Description | Stability | Usefulness |
|---|---|---|---|
| `address` | Client IP observed by backend | Semi-stable | Network/ASN fingerprinting |
| `lookup_status` | `ok`, `not_configured`, `missing` | Volatile | Health of IP geo enrichment |
| `geo.*` | Provider-specific geo fields | Volatile | City/region/country, ISP, ASN |
| `source` | `server` | Stable | Provenance indicator |

Notes:
- IP geo enrichment is performed on the backend if `KBIO_IP_GEO_URL` is configured.
- Example: `KBIO_IP_GEO_URL="https://ipapi.co/{ip}/json/"`.
- If not configured, `lookup_status` is `not_configured` and only `address` is stored.
- The backend honors `X-Forwarded-For` when present.

---

## 3) Determinism & matching guidance

- **High confidence**: repeated `location_extracted` within a short time window + matching `location_ip` region.
- **Medium confidence**: IP geo region + device telemetry match.
- **Low confidence**: IP geo only (carrier NAT, VPNs, and mobile networks can shift).

Location should be used as a **supporting signal**, not a primary device identifier.
