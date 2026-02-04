# Image Intake and Analysis API

**Status:** Draft
**Priority:** Critical
**Owner:** KaiDetect Engineering
**Created:** 2026-01-31
**Last Updated:** 2026-01-31

---

## Overview

### Summary
Provide a stable, versioned API to submit an image for analysis and receive a structured result (risk score, classification, evidence summary, and audit metadata) suitable for refund/claims/KYC workflows.

### Facts vs Inferences (No-Ambiguity)
- `facts`: deterministic observations (file format, width/height, decode status, version strings, provenance verification status when present).
- `probabilities`/`decision`/`localization`: probabilistic inferences that must carry confidence and `evidence_grade`.

### Problem Statement
Customers need a reliable way to integrate KaiDetect into production flows. Without a consistent API contract, integrations are slow, errors are ambiguous, and decision outcomes are not auditable.

### Goals
- Accept images via upload and/or URL reference and start an analysis.
- Return a deterministic, versioned analysis result with stable error codes.
- Support asynchronous processing for large volumes while offering a synchronous option for low-latency paths.

### Non-Goals
- Provide a full end-user upload UI (customers can build this).
- Perform customer policy decisions (KaiDetect returns risk + evidence; customers decide policy).

---

## User Stories

### Primary User Story
**As a** platform engineer integrating fraud tooling
**I want to** submit images to KaiDetect and receive structured analysis results
**So that** I can route claims to review, request additional proof, or approve based on risk and evidence.

### Additional User Stories
- As a fraud analyst, I want an analysis ID I can reference in audit logs and case notes.
- As a risk manager, I want model and configuration versions included so I can investigate changes and regressions.
- As a compliance analyst, I want consistent error handling so workflows fail safely and predictably.

---

## Functional Requirements

### Core Functionality
The API accepts images, validates inputs, runs analysis (sync or async), and returns a result payload that includes:
- decision summary (label + risk score + confidence),
- evidence summary (top signals and optional region highlights),
- audit metadata (timestamps, versions, tenant, request id),
- and actionable error codes when analysis cannot be completed.

### User Flow
1. Customer system calls `POST /v1/analyses` with either an image upload or image URL and optional context.
2. KaiDetect validates the request and returns:
   - `202 Accepted` with `analysis_id` for async processing, or
   - `200 OK` with a full result for sync processing (when enabled).
3. Customer system polls `GET /v1/analyses/{analysis_id}` or receives a webhook callback (if configured).
4. Customer system stores the result (or reference) and routes the case accordingly.

### Acceptance Criteria
- [ ] API supports `multipart/form-data` upload with common image types (JPEG/PNG/WebP) and explicit rejection for unsupported types.
- [ ] API supports URL ingestion with allowlist controls (customer-configurable) and clear download errors.
- [ ] Every successful request returns an `analysis_id` and includes `decision_version`, `rule_library_version`, and (when applicable) `model_version` + `config_version` in the result.
- [ ] Errors use stable, documented error codes and include a safe remediation hint.
- [ ] Results are deterministic given the same input and same model/config versions.
- [ ] Results include a `decision.recommended_action` field suitable for workflow routing (e.g., `allow`, `route_to_review`, `request_more_proof`, `block`).

---

## Technical Implementation

### Architecture Overview
API gateway receives requests, validates inputs, stores minimal artifacts per retention policy, enqueues analysis jobs, and serves results from a results store. A synchronous path can run the same pipeline inline with strict timeouts.

### Components Affected
- **API Service:** request validation, auth, response contracts, rate limiting.
- **Storage Layer:** optional image storage and derived artifact storage, tenant-scoped.
- **Job Queue / Workers:** asynchronous analysis execution.
- **Results Store:** analysis results, status, and audit metadata.

### Data Model Changes
```text
analyses
  - analysis_id: string (uuid)
  - tenant_id: string
  - created_at: timestamp
  - completed_at: timestamp?
  - status: enum('queued','running','completed','failed')
  - input_ref: string (storage key or external url hash)
  - model_version: string
  - rule_library_version: string
  - decision_version: string
  - config_version: string
  - result_json: json
  - error_code: string?
  - error_message: string?
  - request_id: string?
```

### API Changes
```http
POST /v1/analyses
Content-Type: multipart/form-data | application/json

Multipart fields:
  - image: binary
  - context: json (optional)

JSON body (url ingestion):
  {
    "image_url": "https://...",
    "context": { "domain": "quick-commerce", "workflow": "refund", "case_id": "..." }
  }

Response (async):
  202 { "analysis_id": "...", "status": "queued" }

GET /v1/analyses/{analysis_id}
  200 {
    "analysis_id": "...",
    "status": "completed",
    "facts": {
      "format": "jpeg|png|webp",
      "width": 0,
      "height": 0
    },
    "decision": {
      "label": "likely_clean" | "likely_tampered" | "likely_ai_edited" | "likely_ai_generated" | "insufficient_evidence",
      "risk_score": 0.0-1.0,
      "confidence": 0.0-1.0,
      "recommended_action": "allow" | "route_to_review" | "request_more_proof" | "block"
    },
    "probabilities": {
      "clean": 0.0,
      "tampered": 0.0,
      "ai_generated": 0.0,
      "ai_edited": 0.0
    },
    "evidence_grade": "A|B|C|D|E",
    "fields": [
      {
        "field_type": "expiry_date|batch_number|amount|document_date|price",
        "text": "03/25",
        "ocr_confidence": 0.82,
        "validation": { "status": "pass|fail|unknown", "reasons": ["..."] },
        "where": { "x": 120, "y": 260, "w": 180, "h": 80 }
      }
    ],
    "provenance": {
      "status": "not_present|present_unverified|verified|verification_failed",
      "scheme": "c2pa|other",
      "signer_trust": "unknown|trusted|untrusted",
      "binding": "unknown|valid|invalid",
      "summary": { "has_capture_assertion": true, "has_edit_assertion": true, "asserted_ai_used": true },
      "caveats": [ "provenance_can_be_stripped_by_platforms" ]
    },
    "replay_detection": {
      "status": "no_match|near_match|exact_match|not_enabled",
      "best_match": { "analysis_id": "prev-...", "match_score": 0.93, "notes": "..." }
    },
    "evidence_summary": {
      "top_signals": [ { "name": "...", "strength": 0.0-1.0, "notes": "..." } ],
      "suspect_regions": [ { "x":0, "y":0, "w":0, "h":0, "label":"...", "confidence": 0.0-1.0 } ],
      "probable_alternatives": [ "glare/reflection", "heavy recompression", "screenshot laundering" ],
      "caveats": [ "low_resolution", "heavy_compression", "roi_occluded" ]
    },
    "explainability": {
      "reason_codes": [ "..." ],
      "explanations": [ { "title": "...", "what_we_saw": "...", "why_it_matters": "...", "where": { "x":0, "y":0, "w":0, "h":0 } } ]
    },
    "localization": {
      "coordinate_space": "original_image_pixels",
      "tamper_mask_rle": "optional",
      "tamper_heatmap_ref": "optional",
      "overlay_ref": "optional"
    },
    "model_version": "...",
    "rule_library_version": "...",
    "decision_version": "...",
    "config_version": "...",
    "timing_ms": { "total": 0 }
  }

Errors:
  400 (invalid input), 401/403 (auth), 404 (unknown analysis_id),
  413 (too large), 415 (unsupported type), 429 (rate limited), 500/503
```

### Dependencies
- Object storage (or pluggable storage adapter) for optional artifact retention.
- Queue system for async processing.
- Authn/Authz integration (API keys, tenant scoping).

---

## Integration Points

### Existing Features
- **Forensics Signal Extraction:** depends on it to compute pixel/metadata signals.
- **Forensics Rule Engine and Rule Library:** depends on it to produce deterministic reason codes and rule-based evidence.
- **AI-Generated and Edited Image Detection:** optional (Phase 2) to produce model classifications.
- **Manipulation Localization and AI Marking:** integrates to expose masks/heatmaps/regions in API results.
- **OCR and Structured Field Consistency:** integrates to expose extracted fields and ROI hints (when enabled).
- **Provenance and Watermark Verification:** integrates to expose provenance summary (when present/enabled).
- **Replay Attack Detection and Image Fingerprinting:** integrates to expose near-duplicate reuse evidence (when enabled).
- **Decisioning, Thresholds, and Routing:** depends on it to map scores to actions.
- **Evidence Reporting:** integrates to include evidence summaries/region highlights in the payload.
- **Privacy, Retention, and Audit Controls:** depends on it for storage, logging, and access controls.

### Affected Workflows
- Refund/claims intake pipelines (synchronous decision vs. async queue).
- Case management systems (storing `analysis_id` and decision metadata).

### Backward Compatibility
- Version API under `/v1` and use additive changes only within a version.
- New fields must be optional with sensible defaults.
- Breaking changes require a `/v2` with documented migration.

---

## Edge Cases & Error Scenarios

### Edge Cases
1. **Very small images**
   - **Scenario:** Image is below minimum resolution (e.g., < 256px on shortest side).
   - **Expected Behavior:** Return `insufficient_evidence` with a clear remediation.
   - **Handling:** `400` with error code `IMAGE_TOO_SMALL` or `200` with `label=insufficient_evidence` (configurable).

2. **Image laundering**
   - **Scenario:** Screenshot or heavily recompressed image reduces forensic signal.
   - **Expected Behavior:** Result includes uncertainty and may return `insufficient_evidence`.
   - **Handling:** Include a `top_signals` note: "Heavy recompression reduces confidence."

### Error Scenarios
1. **Unsupported media type**
   - **Trigger:** Upload is HEIC/TIFF or unknown.
   - **User Impact:** Request fails immediately.
   - **Error Message:** "Unsupported image type. Supported: jpg, png, webp."
   - **Recovery:** Convert to supported type and retry.

2. **URL fetch failure**
   - **Trigger:** URL is unreachable, times out, or blocked by allowlist.
   - **User Impact:** No analysis result.
   - **Error Message:** "Failed to fetch image from URL. Check URL access and allowlist settings."
   - **Recovery:** Upload directly or fix access controls.

### Validation Rules
- Max upload size: configurable (default 10MB).
- Allowed types: jpg/jpeg, png, webp.
- URL ingestion: https only by default; allowlist/denylist controls.
- Context fields: max lengths; reject unbounded payloads.

### Boundary Conditions
- Queue backlog: return `202` quickly and provide estimated delay if available.
- Worker timeouts: mark analysis as failed with `ANALYSIS_TIMEOUT` and retry policy (configurable).

---

## Test Cases

### Unit Tests
- [ ] Validate file type detection and MIME enforcement.
- [ ] Validate request schema for URL ingestion and context parsing.
- [ ] Ensure error codes are stable and mapped correctly.

### Integration Tests
- [ ] End-to-end async: `POST /v1/analyses` -> worker -> `GET /v1/analyses/{id}` returns completed result.
- [ ] URL ingestion: allowed URL fetch success path and blocked URL path.
- [ ] Rate limiting per tenant.

### E2E Tests
- [ ] Happy path: upload image, receive result, verify fields are present.
- [ ] Error path: upload unsupported type, verify 415 + message.
- [ ] Edge path: tiny image returns insufficient evidence outcome.

### Performance Tests
- [ ] p95 latency <= 1.5s for synchronous mode on standard images.
- [ ] Sustained throughput test at expected customer peak QPS.

### Security Tests
- [ ] Auth required for all endpoints; tenant isolation enforced.
- [ ] URL ingestion SSRF protections (block private IP ranges, metadata endpoints).
- [ ] Audit logs emitted for access to stored artifacts (if stored).

---

## UI/UX Considerations

### User Interface Changes
None required for API-only deployments. If an internal console exists, it should display `analysis_id`, versions, and decision summary.

### User Experience Flow
API clients should be able to use the system without guesswork: clear errors, stable schemas, and deterministic results.

### Accessibility Requirements
N/A (API surface).

### Mobile/Responsive Considerations
N/A (API surface).

---

## Security & Privacy

### Authentication Requirements
- API keys per tenant with rotation support.

### Authorization Rules
- Tenants can only access their own analyses.
- Admin-only endpoints (if any) must be role-scoped.

### Data Privacy
- Support "no-store" mode where images are processed in-memory and only derived results are stored (where feasible).
- Retention policies must be configurable per tenant.

### Audit Logging
- Log: create analysis, fetch result, access stored artifacts, config changes affecting decision thresholds.

---

## Performance Considerations

### Expected Load
Large spikes during refund peaks; batch reprocessing for backfills; potential high-volume ingestion for shadow mode.

### Performance Requirements
- Sync: p95 <= 1.5s, p99 <= 3.0s (configurable).
- Async: `POST` returns within 150ms p95 under normal load.

### Optimization Strategies
- Normalize images once and cache derived representations.
- De-duplicate by perceptual hash to avoid recompute (customer-configurable).

---

## Monitoring & Observability

### Metrics to Track
- Request rate, success rate, error rate by code.
- Queue depth, worker utilization, analysis latency distribution.

### Alerts
- p95 latency regression > 20% over 30 minutes.
- Error rate > 1% for 10 minutes (excluding client errors).

### Logging
- Structured logs with `tenant_id`, `analysis_id`, `request_id`, and error codes.

---

## Rollout Plan

### Phases
1. **Phase 1:** Async-only API with result polling; limited evidence summary.
2. **Phase 2:** Add sync mode + webhooks + richer evidence payload.

### Feature Flags
- Enable/disable sync mode, URL ingestion, artifact storage, de-duplication.

### Rollback Strategy
- Versioned models/configs; revert model/config pointers.
- Keep `/v1` contract stable; rollback is a configuration switch, not a contract change.

---

## Open Questions

- [ ] Should `insufficient_evidence` be a 200 "completed analysis" outcome or a 4xx "invalid input" outcome?
- [ ] What are the initial default retention policies per domain (quick commerce vs. banking/KYC)?

---

## References

- PRD: `PRD.md`
- ETHOS: `ETHOS.md`
