# Privacy, Retention, and Audit Controls

**Status:** Draft
**Priority:** Critical
**Owner:** KaiDetect Engineering + Security/Privacy
**Created:** 2026-01-31
**Last Updated:** 2026-01-31

---

## Overview

### Summary
Provide tenant-scoped controls for image retention, artifact storage, access auditing, and training usage so KaiDetect can be safely deployed in fraud, refunds, and regulated document workflows.

### Problem Statement
Images and documents can be sensitive. Customers need to control what is stored, for how long, who can access it, and whether it can be used to improve models. Without these controls, enterprise adoption is blocked and privacy risk increases.

### Goals
- Support "no-store" and retention-based storage modes.
- Provide audit logs for access to analyses, images, and evidence artifacts.
- Support data deletion and export for compliance needs.

### Non-Goals
- Provide legal advice or compliance certification; we provide controls that support compliance.

---

## User Stories

### Primary User Story
**As a** security/privacy stakeholder at a customer
**I want to** control retention and access to images and derived artifacts
**So that** we can comply with internal policies and regulations.

### Additional User Stories
- As a compliance analyst, I want audit logs and exports to support investigations.
- As a product owner, I want clear defaults that minimize risk while preserving usefulness.

---

## Functional Requirements

### Core Functionality
Tenant-configurable controls:
- **Retention modes**
  - no-store: process in-memory; store only derived results (configurable).
  - short retention: store raw images and artifacts for N days (e.g., 7/14/30/90).
  - extended retention: only for customers who need it, with explicit justification.
- **Artifact controls**
  - store/disable overlays, thumbnails, intermediate maps.
  - allow derived-feature-only storage when possible.
- **Access control**
  - API key scoping and role-based permissions for console.
  - least-privilege access to artifacts and exports.
- **Audit logging**
  - log access to analyses, images, artifacts, exports, and config changes.
- **Deletion**
  - delete-by-analysis_id and delete-by-time-range (tenant-scoped).
- **Training usage**
  - explicit opt-in policies per tenant: no training, derived-features-only, or approved raw usage.
 - **Fingerprinting and linking**
  - store/disable perceptual fingerprints used for replay detection (tenant-scoped).
  - control whether prior case IDs can be surfaced in match evidence.
 - **Provenance**
  - control whether provenance manifests (if present) are stored, or only a derived verification summary.

### User Flow
1. Tenant admin configures retention and training settings.
2. Analysis pipeline stores artifacts according to settings (or not at all).
3. Authorized users access reports/artifacts; access is logged.
4. Tenant can request deletion/export as needed.

### Acceptance Criteria
- [ ] Tenant can run in no-store mode while still receiving analysis results.
- [ ] Retention policy is enforced for raw images and derived artifacts.
- [ ] Audit logs capture all sensitive access and config changes, are immutable, and exportable.
- [ ] Deletion requests remove stored artifacts and mark analyses as deleted where applicable.
- [ ] Training usage settings are enforced and auditable.

---

## Technical Implementation

### Architecture Overview
Store raw images and derived artifacts in tenant-scoped storage namespaces with lifecycle policies. Provide an access layer that checks authorization and emits audit logs. Implement deletion workflows that remove stored objects and update analysis records.

### Components Affected
- **Storage Adapter:** tenant-scoped object storage keys and lifecycle enforcement.
- **Policy Engine:** applies retention and training usage rules.
- **Audit Log Service:** append-only logs and export APIs.
- **Deletion Worker:** performs deletion tasks and verifies completion.

### Data Model Changes
```text
tenant_privacy_settings
  - tenant_id: string
  - retention_mode: enum('no_store','retention')
  - retention_days: int?
  - store_overlays: boolean
  - store_thumbnails: boolean
  - training_mode: enum('no_training','derived_only','approved_raw')
  - updated_at: timestamp

audit_events
  - event_id: string
  - tenant_id: string
  - actor_id: string?
  - actor_type: enum('api_key','user','system')
  - action: string (e.g., 'analysis.create','artifact.view','config.update')
  - resource_type: string
  - resource_id: string
  - metadata_json: json
  - created_at: timestamp
```

### API Changes
Optional admin endpoints:
```http
GET /v1/tenants/{tenant_id}/privacy-settings
PUT /v1/tenants/{tenant_id}/privacy-settings
POST /v1/tenants/{tenant_id}/deletions
GET /v1/tenants/{tenant_id}/audit-exports
```

### Dependencies
- Storage backend with lifecycle policies.
- Secure logging/append-only store for audit events.

---

## Integration Points

### Existing Features
- **Analysis API:** must enforce retention decisions at ingestion.
- **Forensics Signal Extraction / Evidence Reporting:** must respect artifact storage toggles.
- **Analyst Console:** must respect RBAC and log access.
- **Feedback and Labeling:** must respect training usage policy and export controls.

### Affected Workflows
- Enterprise onboarding and security review.
- Compliance audits and incident response.

### Backward Compatibility
Defaults should be conservative and additive. Changes to defaults must be communicated and gated per tenant.

---

## Edge Cases & Error Scenarios

### Edge Cases
1. **Conflicting requirements**
   - **Scenario:** Customer wants no storage but also wants visual overlays in console.
   - **Expected Behavior:** Provide derived overlays only if allowed; otherwise show summary-only.
   - **Handling:** Clear error/UI messaging and configuration validation.

### Error Scenarios
1. **Deletion failure**
   - **Trigger:** Storage backend error.
   - **User Impact:** Data not deleted on time.
   - **Error Message:** "Deletion is in progress. Some artifacts may still be removing."
   - **Recovery:** Retry with backoff; alert operators if SLA breached.

### Validation Rules
- retention_days must be within allowed range (e.g., 0..365).
- training_mode transitions to less restrictive modes require elevated authorization and explicit acknowledgement.

### Boundary Conditions
- No-store mode must avoid writing raw images to disk/logs (including temporary files where feasible).

---

## Test Cases

### Unit Tests
- [ ] Policy enforcement: storage on/off, overlay toggles, retention days.
- [ ] Audit event emission for access actions.

### Integration Tests
- [ ] No-store tenant: analyze image and verify no raw artifact keys created.
- [ ] Retention tenant: verify lifecycle policy tagging and expiration behavior (simulated).
- [ ] Deletion request removes artifacts and marks record appropriately.

### E2E Tests
- [ ] Console view triggers audit events.
- [ ] Export audit logs and verify content.

### Performance Tests
- [ ] Audit logging overhead remains low.

### Security Tests
- [ ] Tenant isolation in storage keys and audit exports.
- [ ] Verify logs do not contain raw image bytes or sensitive content.

---

## UI/UX Considerations

### User Interface Changes
Admin settings page (if console exists) for:
- retention mode/days,
- artifact toggles,
- training usage settings,
- audit export and deletion controls.

### User Experience Flow
Defaults are privacy-preserving; customers can opt in to more retention/exports with clear tradeoff explanations.

### Accessibility Requirements
Settings UI uses clear labels and confirmations for high-impact changes.

### Mobile/Responsive Considerations
Admin settings can be desktop-first; basic viewing still works on smaller screens.

---

## Security & Privacy

### Authentication Requirements
Strong auth for admin endpoints; API key scopes for service-to-service calls.

### Authorization Rules
Only tenant admins can change privacy settings; all reads/writes are logged.

### Data Privacy
Support redaction options for exports and strict controls for training usage.

### Audit Logging
Audit logs are tamper-evident/append-only and exportable per tenant.

---

## Performance Considerations

### Expected Load
Audit events can be high volume; must be scalable.

### Performance Requirements
Audit logging must not degrade analysis latency materially.

### Optimization Strategies
Batch writes for audit logs; asynchronous export generation.

---

## Monitoring & Observability

### Metrics to Track
- Audit event ingestion rate and lag.
- Deletion backlog and SLA adherence.

### Alerts
- Deletion backlog exceeding threshold.
- Audit log ingestion failures.

### Logging
Operational logs for policy enforcement errors (no sensitive content).

---

## Rollout Plan

### Phases
1. **Phase 1:** No-store mode + basic audit logging for analysis access.
2. **Phase 2:** Full retention policies + deletion workflows + audit exports.

### Feature Flags
- Enable admin endpoints; enable exports; enable deletion APIs.

### Rollback Strategy
Disable admin endpoints; keep conservative defaults; preserve audit logs.

---

## Open Questions

- [ ] What are the default privacy settings for pilot customers in quick commerce vs. banking?
- [ ] Which exports are required for compliance (CSV, JSON, PDF) and at what cadence?

---

## References

- PRD: `PRD.md`
- Related: `features/analysis-api.md`, `features/analyst-review-console.md`
