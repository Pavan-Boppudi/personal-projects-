# Analyst Review Console (Triage + Case Linking)

**Status:** Draft
**Priority:** Medium
**Owner:** KaiDetect Product + Engineering
**Created:** 2026-01-31
**Last Updated:** 2026-01-31

---

## Overview

### Summary
Provide a lightweight web console for analysts and managers to review flagged analyses, view evidence, record outcomes/overrides, and export audit information.

### Problem Statement
Many customers can integrate via API, but teams still need a human review surface to trust outputs, investigate edge cases, and operationalize feedback. Without a console, evidence is underused and labeling workflows are fragmented.

### Goals
- Enable triage of analyses and quick evidence review.
- Allow analysts to record outcomes/overrides with reason codes.
- Support filtering by workflow, risk level, and detection type.

### Non-Goals
- Replace full customer CRM/case management systems.
- Provide a customer-facing portal for end users submitting claims.

---

## User Stories

### Primary User Story
**As a** fraud analyst
**I want to** review flagged cases with evidence and record my decision
**So that** I can process claims efficiently and improve system accuracy via feedback.

### Additional User Stories
- As a manager, I want dashboards and filters to monitor volumes and outcomes.
- As a compliance analyst, I want to export an audit-ready report for a case.

---

## Functional Requirements

### Core Functionality
- List analyses (recent and searchable).
- Filter/sort by: status, workflow, risk score, label, time range, domain pack, decision version.
- View details: original image (if retained), evidence summary, overlays, versions, and caveats.
- Record analyst action: allow/review/deny/escalate + reason code + free-text note.
- Export evidence/report (JSON and optional PDF).

### User Flow
1. Analyst opens console and sees a queue of flagged analyses.
2. Analyst selects an item and reviews evidence.
3. Analyst records an outcome and (optionally) requests more proof.
4. Outcome is stored and available for reporting and training feedback (subject to configuration).

### Acceptance Criteria
- [ ] Role-based access (analyst vs. manager/admin).
- [ ] All actions are audit logged.
- [ ] Console remains usable at high volume (pagination, search, performant filters).
- [ ] Override outcomes flow into the feedback pipeline (if enabled).

---

## Technical Implementation

### Architecture Overview
A web UI backed by a console API that reads analysis results and evidence artifacts. Writes outcomes/overrides to a feedback store. Access is tenant-scoped with role-based authorization.

### Components Affected
- **Console UI:** triage list, detail page, overlay viewer.
- **Console API:** query analyses, fetch reports, submit outcomes.
- **Auth/RBAC:** user roles and session management.
- **Feedback Store:** persistent storage for overrides and labels.

### Data Model Changes
```text
analysis_feedback
  - feedback_id: string
  - analysis_id: string
  - tenant_id: string
  - actor_id: string
  - action: enum('allow','route_to_review','request_more_proof','block','escalate')
  - reason_code: string
  - notes: string?
  - created_at: timestamp
```

### API Changes
```http
GET /v1/console/analyses?filters...
GET /v1/console/analyses/{analysis_id}
POST /v1/console/analyses/{analysis_id}/feedback
  { "action": "...", "reason_code": "...", "notes": "..." }
```

### Dependencies
- Auth provider or internal auth (tenant SSO later).
- Artifact serving if images/overlays are retained.

---

## Integration Points

### Existing Features
- **Analysis API:** source of analysis results.
- **Evidence Reporting:** renders evidence view and exports.
- **Feedback and Labeling:** stores analyst outcomes and feeds evaluation/training.
- **Privacy, Retention, and Audit Controls:** governs what can be displayed and logged.

### Affected Workflows
- Human review operations.
- Calibration and threshold tuning (via outcome feedback).

### Backward Compatibility
Console is additive; does not change API contracts used by customers.

---

## Edge Cases & Error Scenarios

### Edge Cases
1. **No image retention**
   - **Scenario:** Tenant runs in no-store mode.
   - **Expected Behavior:** Console can still show evidence summary and decision metadata; image display is hidden.
   - **Handling:** Clear UI messaging: "Image not retained per tenant policy."

### Error Scenarios
1. **Artifact fetch denied**
   - **Trigger:** Role lacks access to raw artifacts.
   - **User Impact:** Overlay/image not visible.
   - **Error Message:** "You do not have permission to view this artifact."
   - **Recovery:** Request role upgrade; view summary only.

### Validation Rules
- Feedback reason codes must come from an allowed set (configurable per tenant).

### Boundary Conditions
- High volume: pagination and search are required; avoid loading all analyses at once.

---

## Test Cases

### Unit Tests
- [ ] Role gating and permission checks.
- [ ] Feedback form validation and reason code enforcement.

### Integration Tests
- [ ] Fetch analysis list and details for tenant-scoped user.
- [ ] Submit feedback and verify it is stored and appears in analytics.

### E2E Tests
- [ ] Analyst reviews a flagged analysis, views evidence, submits feedback successfully.

### Performance Tests
- [ ] List page loads within 1s p95 for typical filter queries.

### Security Tests
- [ ] Authorization prevents cross-tenant access.
- [ ] CSRF protections for console sessions (if cookie-based).

---

## UI/UX Considerations

### User Interface Changes
- Triage queue view
- Detail view with overlay viewer and evidence summary
- Feedback panel with actions + reason codes
- Admin settings for filters and thresholds (optional; may live elsewhere)

### User Experience Flow
Design for speed: keyboard shortcuts, quick action buttons, and clear confidence/caveat display.

### Accessibility Requirements
Keyboard navigation, screen-reader friendly labels, and non-color-dependent indicators.

### Mobile/Responsive Considerations
Mobile is secondary; ensure basic readability and zoomable overlays.

---

## Security & Privacy

### Authentication Requirements
Console access requires authenticated user sessions; support SSO later.

### Authorization Rules
RBAC: analyst view vs. admin configuration vs. export permissions.

### Data Privacy
Respect tenant retention/no-store settings; redact sensitive fields in exports if configured.

### Audit Logging
Log: views, downloads, and feedback submissions.

---

## Performance Considerations

### Expected Load
Primarily for flagged cases; spikes during fraud waves and audits.

### Performance Requirements
Fast list/filter operations and responsive overlay viewer.

### Optimization Strategies
Server-side pagination and indexing on common filters.

---

## Monitoring & Observability

### Metrics to Track
- Active analyst users and feedback submission rates.
- Time-to-decision for flagged cases.

### Alerts
- Elevated error rate fetching analyses or artifacts.

### Logging
Structured logs for console actions with actor_id and analysis_id.

---

## Rollout Plan

### Phases
1. **Phase 1:** Read-only evidence viewer for pilot debugging.
2. **Phase 2:** Add feedback submission and basic queue filters.

### Feature Flags
- Enable console per tenant; enable image/overlay display; enable exports.

### Rollback Strategy
Disable console feature flag without impacting API usage.

---

## Open Questions

- [ ] Do early customers want a console, or is API-only sufficient for MVP?
- [ ] What minimal set of filters and dashboards are needed for pilot success?

---

## References

- PRD: `PRD.md`
- Related: `features/evidence-reporting-and-explainability.md`, `features/feedback-and-labeling.md`

