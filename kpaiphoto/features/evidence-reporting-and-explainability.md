# Evidence Reporting and Explainability

**Status:** Draft
**Priority:** High
**Owner:** KaiDetect Product + Engineering
**Created:** 2026-01-31
**Last Updated:** 2026-01-31

---

## Overview

### Summary
Generate an analyst-friendly evidence report for each analysis that explains what is suspicious, why, how confident the system is, and what the recommended next actions are, including optional region highlights and downloadable artifacts.

### Key Concepts (Plain Language)
- **Reason code**: a stable label for a detection reason (helps audits and training).
- **Suspect region**: the part of the image most likely modified (e.g., expiry date area).
- **Confidence caveat**: a clear note when the image is too low quality or heavily laundered.
- **Evidence grade**: the reliability grade that controls allowed language (A/B/C/D/E).

### Problem Statement
Fraud and compliance teams need more than a score. Without evidence, they cannot trust the output, train new analysts, or defend decisions. Evidence must be actionable and avoid overly technical jargon, while still being auditable.

### Goals
- Provide a concise "triage view" (risk + top reasons) plus a detailed view on demand.
- Include suspect region highlights when available.
- Provide audit-ready exports for compliance workflows.

### Non-Goals
- Expose internal raw model internals that are not stable or interpretable.
- Provide a full case management system (covered separately).

---

## User Stories

### Primary User Story
**As a** fraud analyst
**I want to** see why an image was flagged, with highlighted suspicious regions
**So that** I can make a fast and defensible decision.

### Additional User Stories
- As a compliance analyst, I want an exportable report that can be attached to a case file.
- As a risk manager, I want consistent evidence language across analysts and time.

---

## Functional Requirements

### Core Functionality
For each analysis, produce:
- **Evidence Summary**: top 3-5 reason codes with plain-language notes.
- **Confidence/Caveats**: explain uncertainty drivers (low resolution, heavy recompression, occluded ROI).
- **Region Highlights** (optional): bounding boxes/masks with labels (expiry date region, inpainted area).
- **Recommended Next Actions**: allow/review/request more proof/block (policy-safe).
- **Audit Metadata**: model versions, config/threshold versions, timestamps.
- **Probabilistic view (calibrated)**: show class probabilities (clean/tampered/ai_generated/ai_edited) to support thresholding and reviewer intuition.
- **Probable alternative explanations**: when confidence is not high, include plausible non-fraud explanations (glare, compression, screenshot laundering) to prevent overconfidence.
- **Evidence grade**: explicitly label whether the result is based on hard facts (A/B) or forensic corroboration (C/D) or insufficient evidence (E), per `features/signal-reliability-and-evidence-grading.md`.

For rules-first MVP, the "Evidence Summary" is primarily derived from the **triggered forensic rules** (e.g., "noise mismatch in ROI" + "local recompression inconsistency"), with short explanations that do not require the reader to know forensics jargon.

When localization is available, the report must tie explanations to *where* they occur:
- "Expiry-date region shows inconsistent noise texture compared to the surrounding label."
- "The highlighted region recompresses differently than the rest of the image."

Export formats (initial):
- JSON payload embedded in analysis result.
- Optional PDF export for compliance use cases.

Evidence report should also be able to render:
- **Extracted fields** (expiry date, amount) with where they were read from and OCR confidence.
- **Provenance verification status** (when present) with clear caveats.
- **Replay match evidence** (if the same/near-identical image was used before).

### User Flow
1. Analysis pipeline produces decision + reason codes + optional artifacts.
2. Reporter selects an evidence template (generic or domain pack) and renders summary.
3. Console (if present) shows triage view; users can expand for details and exports.

### Acceptance Criteria
- [ ] Evidence summary uses stable reason codes and plain-language notes.
- [ ] Report includes confidence and explicit caveats.
- [ ] When suspect regions exist, report includes coordinates and labels.
- [ ] Export includes model/config/decision versions and is reproducible for the same input.

---

## Technical Implementation

### Architecture Overview
Evidence reporting is a rendering layer over the structured outputs from signal extraction, model detection, and decisioning. It uses templates (generic + domain-specific) and references stored artifacts by ID when present.

### Components Affected
- **Evidence Renderer:** transforms signals/reasons into human-readable explanations.
- **Artifact Service:** serves thumbnails/maps/overlays (tenant-scoped).
- **Export Generator:** produces PDF (optional) and other export formats.
- **Console UI (optional):** displays evidence and supports downloads.

### Data Model Changes
```text
evidence_reports
  - analysis_id: string
  - version: string (template version)
  - summary_json: json
  - export_refs_json: json (optional: pdf key, overlay key)
  - created_at: timestamp
```

### API Changes
Optional endpoint(s) if exports are supported:
```http
GET /v1/analyses/{analysis_id}/report.pdf
  200 application/pdf
```

### Dependencies
- Template storage/versioning.
- Optional PDF generation library/service.

---

## Integration Points

### Existing Features
- **Forensics Signal Extraction:** provides signal notes and artifacts.
- **Forensics Rule Engine and Rule Library:** provides the primary reason codes and notes for rules-first evidence summaries.
- **AI-Generated and Edited Image Detection:** provides suspect regions and scores (Phase 2).
- **Domain-Specific Fraud Checks:** provides domain templates and next-step recommendations.
- **Scoring, Decisioning, and Routing:** provides decision, confidence, and reason codes.
- **Manipulation Localization and AI Marking:** provides masks/heatmaps/boxes and per-region confidence for "exact edited section" reporting.
- **Privacy, Retention, and Audit Controls:** governs artifact retention and access logging.

### Affected Workflows
- Analyst triage and decision documentation.
- Compliance reporting and audits.

### Backward Compatibility
- Evidence templates are versioned; analysis result includes `evidence_template_version`.
- Additive changes only within a template version; breaking template changes bump version.

---

## Edge Cases & Error Scenarios

### Edge Cases
1. **No artifacts available**
   - **Scenario:** Artifact storage disabled, or detectors did not produce maps.
   - **Expected Behavior:** Report still provides textual evidence summary and caveats.
   - **Handling:** Display "no region highlights available" with a reason.

2. **Conflicting evidence**
   - **Scenario:** Some signals suggest tampering, others do not.
   - **Expected Behavior:** Report explains uncertainty and suggests safe next action (review/request more proof).
   - **Handling:** Include reason code "conflicting_signals" with plain-language explanation.

### Error Scenarios
1. **Export generation failure**
   - **Trigger:** PDF generator error.
   - **User Impact:** Cannot download PDF.
   - **Error Message:** "Report export is temporarily unavailable. Please retry."
   - **Recovery:** Retry; fall back to JSON evidence.

### Validation Rules
- Evidence output must not include raw sensitive metadata unless explicitly allowed by customer config.

### Boundary Conditions
- Reports must remain readable for both high-confidence and insufficient-evidence outcomes.

---

## Test Cases

### Unit Tests
- [ ] Template rendering with sample inputs (golden snapshots).
- [ ] Reason code mapping to plain-language notes.

### Integration Tests
- [ ] Expiry-date edit case includes ROI highlight label and recommended "request more proof" if occluded.
- [ ] AI-generated case includes synthetic likelihood and safe routing recommendation.

### E2E Tests
- [ ] Full pipeline produces evidence summary and is accessible via API.
- [ ] PDF export endpoint returns a document with correct metadata (if enabled).

### Performance Tests
- [ ] Report rendering adds minimal latency (< 50ms p95).

### Security Tests
- [ ] Report downloads require authorization; tenant isolation enforced.
- [ ] Access to artifacts is logged.

---

## UI/UX Considerations

### User Interface Changes
If a console exists, provide:
- Triage card: label, risk score, confidence, recommended action.
- Evidence panel: top reasons, caveats, and region overlay viewer.
- Export controls: PDF/JSON download (role-scoped).

### User Experience Flow
Show the minimum required to act, then let users drill into details. Avoid dumping raw technical outputs by default.

### Accessibility Requirements
- All visuals require text descriptions.
- Colorblind-safe overlays; do not rely on red/green alone.

### Mobile/Responsive Considerations
Overlay viewer supports zoom/pan and fits smaller screens.

---

## Security & Privacy

### Authentication Requirements
Report access requires authenticated users/clients.

### Authorization Rules
Role-based access to exports and raw artifacts.

### Data Privacy
Reports should avoid exposing unnecessary PII; support redaction where needed.

### Audit Logging
Log: report views, downloads, and export generations.

---

## Performance Considerations

### Expected Load
Evidence views are concentrated on flagged cases; exports may spike during audits.

### Performance Requirements
Report generation should not become a bottleneck for analysis results.

### Optimization Strategies
Precompute report summary; lazy-generate expensive exports.

---

## Monitoring & Observability

### Metrics to Track
- Evidence view rate (per workflow).
- Export generation success rate and latency.

### Alerts
- Export failures > 2% over 30 minutes.

### Logging
Structured logs for report access with analysis_id and tenant_id (no raw image content).

---

## Rollout Plan

### Phases
1. **Phase 1:** JSON evidence summary in analysis result + basic overlay references.
2. **Phase 2:** Console evidence viewer + PDF export for compliance.

### Feature Flags
- Enable exports; enable overlay artifact serving.

### Rollback Strategy
- Disable exports; revert template version pointer.

---

## Open Questions

- [ ] What evidence artifacts are most valuable to early pilot customers (overlays vs. plain text)?
- [ ] Should the PDF export be available in MVP or post-MVP for regulated customers only?

---

## References

- PRD: `PRD.md`
- Related: `features/scoring-decisioning-and-routing.md`, `features/domain-specific-fraud-checks.md`
