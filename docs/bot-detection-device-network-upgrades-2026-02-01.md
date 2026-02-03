# Bot Detection Device + Network Enhancements (2026-02-01)

## Summary
Enhanced device + network bot detection coverage by adding new high-value rules, aligning feature documentation, augmenting SDK context signals, and expanding the demo UI with detailed rule explanations.

## Backend Changes
**File:** `backend/api/features/_30_bot_detection_call/_03_device_network_scoring.py`

### New rule inputs
- UA headless/automation tokens.
- UA-CH mobile flag (context fallback).
- navigator.platform OS family (platform mismatch check).
- Locale/language list consistency checks.
- Capability stack integrity (storage + graphics + audio disabled).
- Screen width + DPR checks for mobile UA.
- Resource timing summary integrity.

### New rules
- **BOT-21 Headless UA Token**
- **BOT-22 UA-CH Mobile Mismatch**
- **BOT-23 Platform Mismatch**
- **BOT-24 Locale/Languages Missing or Inconsistent**
- **BOT-25 Storage APIs Disabled**
- **BOT-26 Graphics/Audio Stack Disabled**
- **BOT-27 Mobile UA + Desktop Screen**
- **BOT-28 Resource Timing Zeroed**

### New thresholds/config defaults
- `HEADLESS_UA_TOKENS`
- `LANGUAGES_MIN`
- `MOBILE_SCREEN_WIDTH_MIN`
- `MOBILE_PIXEL_RATIO_MAX`
- `RESOURCE_TIMING_MIN_COUNT`
- `RESOURCE_TIMING_ZERO_MAX_MS`

### Scoring / grouping updates
- Headless group now includes BOT-21..BOT-26.
- Network group now includes BOT-28.

## Feature Doc Updates
**File:** `features/bot-detection-device-network.md`

- Added **Signals Used** updates (UA-CH metadata, capability flags, WebRTC).
- Added new sections for capability + locale integrity and network timing integrity.
- Added thresholds and BOT-21..BOT-28 rules.

## SDK Enhancements
**File:** `sdk-js/src/index.ts`

- Added `timezone_offset_minutes` to device and context telemetry.
- Added minimal UA-CH context to unified telemetry payload:
  - `brands`, `mobile`, `platform`

## Signal Catalog Update
**File:** `docs/device-telemetry-signal-catalog.md`

- Added `timezone.offset_minutes` signal.

## Demo UI Enhancements
**File:** `demo-nextjs/app/bot-detection/page.tsx`

- Replaced pill lists with detailed rule cards for **Keyboard**, **Mouse**, and **Device + Network**.
- Updated hero copy and unified response sample to include device/network bot checks.

## Known Gaps / Follow-ups
- BOT-07/08/09/10/11/14/20 still require server-side enrichment (IP/ASN/geo and churn signals) to activate.
- Thresholds are initial defaults and should be tuned per org traffic.

## Files Touched
- `backend/api/features/_30_bot_detection_call/_03_device_network_scoring.py`
- `features/bot-detection-device-network.md`
- `sdk-js/src/index.ts`
- `docs/device-telemetry-signal-catalog.md`
- `demo-nextjs/app/bot-detection/page.tsx`
