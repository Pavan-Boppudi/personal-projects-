# Feedback, Labeling, and Evaluation Loop

**Status:** Draft
**Priority:** High
**Owner:** KaiDetect ML + Product
**Created:** 2026-01-31
**Last Updated:** 2026-01-31

---

## Overview

### Summary
Capture outcomes (analyst overrides, confirmed fraud, customer appeal results) to continuously evaluate and improve KaiDetect, with tenant-controlled privacy settings and clear separation between operational decisions and training data.

### Problem Statement
Attack patterns shift quickly. Without a structured feedback loop, performance will drift and "99% precision" targets will not sustain. Customers also need transparency about how feedback is used and the ability to opt in/out.

### Goals
- Provide a consistent mechanism to record ground-truth outcomes and analyst feedback.
- Maintain evaluation dashboards and regression gates per domain/workflow.
- Enable model improvement using feedback when customers opt in.

### Non-Goals
- Force customers into a shared/global training pool by default.
- Replace full annotation platforms for large-scale labeling (integrate/export instead).

---

## User Stories

### Primary User Story
**As a** risk manager
**I want to** capture confirmed outcomes and analyst overrides with reasons
**So that** we can measure performance, tune thresholds, and improve detection over time.

### Additional User Stories
- As an ML engineer, I want curated evaluation sets and regression tracking by model version.
- As a compliance stakeholder, I want strict controls on how customer images are used for training.

---

## Functional Requirements

### Core Functionality
- Record feedback for an analysis:
  - analyst action and reason code,
  - optional "confirmed outcome" (fraud / legitimate / unknown),
  - optional links to customer case IDs and appeal outcomes,
  - optional notes.
- Support exporting labeled data and metadata (tenant-scoped) for external labeling/training pipelines.
- Provide evaluation metrics by:
  - domain pack,
  - workflow,
  - time range,
  - model version and decision version.

### User Flow
1. Analyst or system submits feedback linked to `analysis_id`.
2. Feedback is stored and (if enabled) used to update evaluation dashboards.
3. If customer opts in, a training pipeline consumes labeled artifacts to retrain/fine-tune models.
4. New model versions are evaluated and canaried before rollout.

### Acceptance Criteria
- [ ] Feedback endpoint accepts structured reason codes and optional outcome labels.
- [ ] Feedback is tenant-scoped and auditable.
- [ ] Customers can configure whether feedback can be used for training, and at what granularity (raw images vs. derived features only).
- [ ] Evaluation views report precision/recall and confidence intervals on defined slices.

---

## Technical Implementation

### Architecture Overview
Feedback writes into a tenant-scoped store. Evaluation jobs aggregate outcomes by slice and version. Training jobs (optional) consume only data permitted by tenant settings and produce new model versions in the model registry.

### Components Affected
- **Feedback API:** ingests outcomes/overrides.
- **Feedback Store:** persists feedback records.
- **Evaluation Jobs:** compute metrics and drift indicators.
- **Model Registry:** stores model versions, evaluation results, and rollout states.

### Data Model Changes
```text
feedback_events
  - feedback_id: string
  - analysis_id: string
  - tenant_id: string
  - workflow: string?
  - domain: string?
  - actor_type: enum('human','system')
  - action: string
  - reason_code: string
  - outcome_label: enum('confirmed_fraud','confirmed_legit','unknown')?
  - notes: string?
  - created_at: timestamp
```

### API Changes
```http
POST /v1/analyses/{analysis_id}/feedback
  {
    "action": "allow|route_to_review|request_more_proof|block|escalate",
    "reason_code": "policy_mismatch|confirmed_tamper|false_positive|insufficient_evidence|...",
    "outcome_label": "confirmed_fraud|confirmed_legit|unknown",
    "notes": "optional"
  }
```

### Dependencies
- Analytics store for aggregations (implementation detail).
- Optional labeling tool integration/export formats.

---

## Integration Points

### Existing Features
- **Analyst Review Console:** primary UI surface for collecting feedback.
- **Scoring, Decisioning, and Routing:** uses feedback to tune thresholds and evaluate calibration.
- **Monitoring, Drift, and Alerting:** uses outcome trends to detect regressions.
- **Privacy, Retention, and Audit Controls:** governs storage and training usage.

### Affected Workflows
- Continuous improvement of models and thresholds.
- Compliance auditing of how training data is used.

### Backward Compatibility
Feedback schemas are additive; reason codes can be extended without breaking clients.

---

## Edge Cases & Error Scenarios

### Edge Cases
1. **Conflicting feedback**
   - **Scenario:** Multiple analysts submit different outcomes for the same analysis.
   - **Expected Behavior:** Keep full history and allow "final outcome" resolution via configured rules.
   - **Handling:** Store all events; evaluation uses the latest confirmed outcome or a designated "final" label.

2. **Delayed ground truth**
   - **Scenario:** Confirmed fraud/legit arrives days later (chargeback, appeal).
   - **Expected Behavior:** Support updates and time-aware evaluation.
   - **Handling:** Allow outcome updates; keep timestamps for analysis.

### Error Scenarios
1. **Invalid reason code**
   - **Trigger:** Client submits unsupported reason code.
   - **User Impact:** Feedback rejected.
   - **Error Message:** "Invalid reason_code. See allowed values."
   - **Recovery:** Retry with valid reason code.

### Validation Rules
- Reason code must be from an allowed set (tenant-configurable with defaults).
- Notes length capped (e.g., 2k chars).

### Boundary Conditions
- Feedback must be accepted even if raw image is not retained (no-store mode).

---

## Test Cases

### Unit Tests
- [ ] Validate reason codes and schema.
- [ ] Ensure tenant isolation on feedback reads/writes.

### Integration Tests
- [ ] Submit feedback then verify it appears in evaluation aggregations.
- [ ] Submit confirmed outcome update and verify evaluation uses latest outcome.

### E2E Tests
- [ ] Analyst submits feedback via console; feedback appears in API and dashboard.

### Performance Tests
- [ ] Feedback ingestion handles bursts during high-volume review periods.

### Security Tests
- [ ] Prevent cross-tenant feedback injection (analysis_id must belong to tenant).

---

## UI/UX Considerations

### User Interface Changes
Feedback forms with:
- action selection,
- reason code dropdown,
- optional confirmed outcome,
- optional notes.

### User Experience Flow
Make feedback quick: defaults and keyboard shortcuts; avoid long forms.

### Accessibility Requirements
Fully keyboard accessible; clear labels and error messages.

### Mobile/Responsive Considerations
Basic feedback submission works on smaller screens.

---

## Security & Privacy

### Authentication Requirements
API keys or user sessions; no anonymous feedback.

### Authorization Rules
Only authorized roles can submit or export feedback data.

### Data Privacy
Training usage requires explicit opt-in and documented retention boundaries.

### Audit Logging
Log all feedback submissions and data exports.

---

## Performance Considerations

### Expected Load
Correlates with flagged volume; may spike during fraud events.

### Performance Requirements
Low-latency writes and scalable aggregation.

### Optimization Strategies
Batch aggregation jobs; append-only event store pattern.

---

## Monitoring & Observability

### Metrics to Track
- Feedback rate per workflow and outcome.
- False positive/false negative indicators over time (from confirmed outcomes).

### Alerts
- Sudden increase in confirmed false positives for a specific model version.

### Logging
Structured feedback logs with tenant_id and analysis_id (no raw image content).

---

## Rollout Plan

### Phases
1. **Phase 1:** Feedback ingestion + basic exports.
2. **Phase 2:** Evaluation dashboards + training opt-in pipeline.

### Feature Flags
- Enable training usage per tenant.
- Enable outcome label fields per tenant.

### Rollback Strategy
Disable training pipeline; keep feedback ingestion (low risk) running.

---

## Open Questions

- [ ] What is the canonical set of reason codes for early pilots?
- [ ] Should "confirmed outcome" be a separate workflow event vs. a field on feedback?

---

## References

- PRD: `PRD.md`
- Related: `features/analyst-review-console.md`, `features/scoring-decisioning-and-routing.md`

