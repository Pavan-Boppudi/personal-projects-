# Feature Checklist: Device Telemetry & Fingerprinting (Web SDK)

# Task: Feature: SDK device signal collector (tiered)

**ID**: TASK-DEV-001  
**Type**: Feature  
**Priority**: High  
**Complexity**: M  
**Estimated Effort**: 6 hours  
**Dependencies**: None  
**Related**: docs/device-telemetry-web-sdk.md

---

## Description

Implement a tiered device telemetry collector in the web SDK that captures minimal and standard signals with strict privacy, performance budgets, and missing-signal reporting.

---

## Acceptance Criteria

- [ ] Minimal tier collects screen, navigator, timezone, and capability matrix only.
- [ ] Standard tier captures downsampled + quantized raw artifacts when `captureMode=raw`.
- [ ] Raw pixel arrays are capped (e.g., 16x16 rgba4) and include stats + anomaly flags.
- [ ] Default rawPixelMode drops full pixel grids (hotspots-only) and emits only `pixels_sample`.
- [ ] Raw pixel capture includes imperfection hotspots (sparse list of local deltas).
- [ ] Hash capture is supported when `captureMode=hash`.
- [ ] Collection obeys consent gating and returns disabled reasons when blocked.
- [ ] Missing signals include a reason code (TIMEOUT, DISABLED_BY_TIER, UNAVAILABLE_OR_BLOCKED).
- [ ] Per-probe timeouts enforced (<= 15ms standard, <= 25ms extended).

---

## Technical Context

### Current State
SDK has basic tracking (metrics/logs) but no device telemetry collector.

### Desired State
SDK can collect tiered device signals and report them in `telemetry.device`.

### Technical Considerations
- Use async probes and short timeouts to avoid long tasks.
- Hash summaries only; never send raw buffers.
- Avoid DOM/text content.

---

## Implementation Guidance

### Approach
1. Add `privacy.collection_tier` and consent flags to SDK config.
2. Implement signal collection helpers for minimal and standard tiers.
3. Enforce time + byte budgets and populate `missing_signals`.

### Files to Modify/Create
- `sdk-js/src/index.ts` - add collector, config, and payload assembly.

---

## Testing Requirements

### Unit Tests
- [ ] Minimal tier omits summaries.* hashes.
- [ ] Timeout returns missing_signals with TIMEOUT.
- [ ] Raw payloads are bounded and sample-based by default (no full grids unless configured).

### Manual Testing Steps
1. Initialize SDK with `captureMode=raw`.
2. Verify payload includes `signals.raw` arrays.
3. Switch to `captureMode=hash` and verify `signals.summaries` is present and `signals.raw` is absent.

---

## Definition of Done

- [ ] Code implemented
- [ ] Manual test passes
- [ ] Documentation updated

---

# Task: Feature: device_alpha payload wrapper and SDK send

**ID**: TASK-DEV-002  
**Type**: Feature  
**Priority**: High  
**Complexity**: S  
**Estimated Effort**: 3 hours  
**Dependencies**: TASK-DEV-001  
**Related**: docs/device-telemetry-web-sdk.md

---

## Description

Wrap telemetry in `device_alpha_payload` and send to backend endpoint once per session.

---

## Acceptance Criteria

- [ ] SDK generates a `fingerprint_id` and includes `device_client_id`.
- [ ] Payload structure matches documentation and includes org/workspace ids.
- [ ] SDK sends payload to backend without blocking UI.

---

## Technical Context

### Current State
SDK only sends metrics/logs.

### Desired State
SDK posts `device_alpha_payload` to a new backend endpoint.

---

## Implementation Guidance

### Approach
1. Generate `fingerprint_id` locally.
2. Build `device_alpha_payload` with `telemetry.device`.
3. POST to `/v1/device-alpha` after org/workspace resolution.

### Files to Modify/Create
- `sdk-js/src/index.ts` - add `sendDeviceAlpha()` and invoke during init.

---

## Testing Requirements

### Manual Testing Steps
1. Start backend and demo app.
2. Confirm request is received and stored.

---

## Definition of Done

- [ ] Code implemented
- [ ] Manual test passes
- [ ] Documentation updated

---

# Task: Feature: backend storage for device_alpha

**ID**: TASK-DEV-003  
**Type**: Feature  
**Priority**: High  
**Complexity**: M  
**Estimated Effort**: 6 hours  
**Dependencies**: TASK-DEV-002  
**Related**: docs/device-telemetry-web-sdk.md

---

## Description

Add a new SQLite table and API endpoints to store `device_alpha_payload` for later device intelligence processing.

---

## Acceptance Criteria

- [ ] New table persists payload and identifiers in SQLite.
- [ ] API endpoints allow create/list/get records.
- [ ] Payload is stored as JSON without schema loss.

---

## Technical Context

### Current State
Backend stores devices, metrics, and logs; no device_alpha table.

### Desired State
Backend can store and retrieve device telemetry snapshots.

---

## Implementation Guidance

### Approach
1. Add SQL table and SQLAlchemy model `DeviceAlpha`.
2. Create schemas, service, and router for CRUD (create/list/get).
3. Wire into v1 router.

### Files to Modify/Create
- `backend/sql/00_init.sql` - add table definition
- `backend/api/db/models/_21_device_alpha.py` - new model
- `backend/api/db/models/__init__.py` - import model
- `backend/api/features/_21_device_alpha/*` - schemas/service/router
- `backend/api/api/_00_v1_router.py` - include router

---

## Testing Requirements

### Manual Testing Steps
1. POST a device_alpha payload.
2. GET list to confirm persistence.

---

## Definition of Done

- [ ] Code implemented
- [ ] Manual test passes
- [ ] Documentation updated

---

# Task: Feature: Demo UI for device telemetry payloads

**ID**: TASK-DEV-005  
**Type**: Feature  
**Priority**: High  
**Complexity**: S  
**Estimated Effort**: 3 hours  
**Dependencies**: TASK-DEV-002, TASK-DEV-003  
**Related**: docs/device-telemetry-web-sdk.md

---

## Description

Enhance the demo app to display the full device_alpha payload from the SDK and the stored device_alpha records from the backend in a readable UI.

---

## Acceptance Criteria

- [ ] UI shows the latest SDK device_alpha payload (full JSON).
- [ ] UI lists stored device_alpha records from `/v1/device-alpha`.
- [ ] UI includes a readable JSON view and high-level metadata.

---

## Testing Requirements

### Manual Testing Steps
1. Load demo app and trigger SDK init.
2. Verify payload appears in UI and backend list updates.

---

## Definition of Done

- [ ] Code implemented
- [ ] Manual test passes
- [ ] Documentation updated

---

# Task: Documentation: device telemetry + feature checklist

**ID**: TASK-DEV-004  
**Type**: Documentation  
**Priority**: Medium  
**Complexity**: XS  
**Estimated Effort**: 1 hour  
**Dependencies**: None  
**Related**: docs/device-telemetry-web-sdk.md

---

## Description

Document the device telemetry collector, payload format, and backend storage expectations. Provide a feature checklist for execution.

---

## Acceptance Criteria

- [ ] Documentation includes tiers, prohibitions, and payload examples.
- [ ] Feature checklist is actionable and versioned.

---

## Definition of Done

- [ ] Docs committed
