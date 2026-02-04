# Monitoring, Drift Detection, and Alerting

**Status:** Draft
**Priority:** High
**Owner:** KaiDetect Engineering + ML Ops
**Created:** 2026-01-31
**Last Updated:** 2026-01-31

---

## Overview

### Summary
Continuously monitor system health, performance, and data/attack drift so KaiDetect remains reliable and accurate as fraud patterns evolve.

### Problem Statement
Even strong models degrade as attackers adapt or customer input distributions shift (new packaging, new camera pipelines, new laundering tactics). Without monitoring and drift detection, performance regressions are discovered late and trust is lost.

### Goals
- Detect operational issues (latency, errors) quickly.
- Detect drift in signal/model score distributions and outcome-based regressions where ground truth is available.
- Provide alerting and dashboards for both engineering and risk stakeholders.

### Non-Goals
- Replace the customer's fraud analytics; focus on KaiDetect-specific metrics and health.

---

## User Stories

### Primary User Story
**As an** operator
**I want to** know when KaiDetect is unhealthy or drifting
**So that** I can respond quickly before customers are impacted.

### Additional User Stories
- As a risk manager, I want weekly performance reports by workflow and model version.
- As an ML engineer, I want drift indicators that tell me what changed and where to investigate.

---

## Functional Requirements

### Core Functionality
Monitoring covers:
- **Service health:** uptime, error rates, latency, queue depth.
- **Pipeline health:** detector timeout rates, artifact generation success rates.
- **Model health:** inference latency, model error rates, score distributions.
- **Data/attack drift:** changes in key forensic signals, laundering indicators, and model output distributions.
- **Outcome-based performance:** precision/recall proxies using confirmed outcomes when available.
 - **Rule health (rules-first MVP):** rule hit rates, category coverage, and shifts by `rule_library_version`.

Dashboards:
- per tenant + per workflow views (tenant-scoped),
- global views for internal operations (if multi-tenant).

### User Flow
1. Metrics are emitted from all pipeline components.
2. Drift jobs compute periodic distribution comparisons and anomaly scores.
3. Alerts trigger when thresholds are breached.
4. Operators investigate using linked logs and affected slice summaries.

### Acceptance Criteria
- [ ] Standard SLO dashboards exist for API and worker pipeline.
- [ ] Drift checks run at defined cadence and produce actionable outputs (which metric shifted, how much, which tenant/workflow).
- [ ] Alerts have owners, severities, and runbook links (even if lightweight initially).
- [ ] Monitoring respects tenant privacy boundaries (no cross-tenant data exposure).

---

## Technical Implementation

### Architecture Overview
Emit structured metrics and logs from services. Maintain a metrics store and alerting system. Run periodic drift jobs that compare recent distributions to baseline windows per tenant/workflow/model version.

### Components Affected
- **Metrics/Telemetry SDK:** consistent metric naming across services.
- **Drift Jobs:** scheduled jobs computing distribution shift (e.g., PSI/KS-style comparisons) and anomaly flags.
- **Alerting:** paging/notifications and dashboards.
- **Reporting:** weekly summaries for stakeholders.

### Data Model Changes
```text
drift_events
  - event_id: string
  - tenant_id: string
  - workflow: string
  - metric_name: string
  - baseline_window: string
  - current_window: string
  - drift_score: float
  - severity: enum('info','warning','critical')
  - created_at: timestamp
```

### API Changes
Optional internal endpoints:
```http
GET /v1/tenants/{tenant_id}/monitoring/summary
GET /v1/tenants/{tenant_id}/monitoring/drift-events
```

### Dependencies
- Metrics backend and alerting tooling (implementation choice).
- Scheduling for drift jobs.

---

## Integration Points

### Existing Features
- **Analysis API:** emits request/latency/error metrics.
- **Forensics Signal Extraction:** emits per-detector latency/timeout and key signal distributions.
- **Forensics Rule Engine and Rule Library:** emits rule hit-rate distributions and category coverage by `rule_library_version`.
- **AI-Generated and Edited Image Detection:** emits inference health and score distributions (Phase 2).
- **Feedback and Labeling:** provides outcome-based signals for true performance when available.
- **Adversarial Evaluation and Regression Suite:** provides baselines, regression gates, and expected distributions.

### Affected Workflows
- Operational incident response.
- Model release gating and rollback decisions.

### Backward Compatibility
Metric names are treated as public within the org; changes require migration and documentation.

---

## Edge Cases & Error Scenarios

### Edge Cases
1. **Low volume tenants**
   - **Scenario:** Not enough samples to compute stable drift metrics.
   - **Expected Behavior:** Avoid noisy alerts.
   - **Handling:** Use minimum sample thresholds; report as "insufficient samples."

### Error Scenarios
1. **Telemetry pipeline outage**
   - **Trigger:** Metrics backend unavailable.
   - **User Impact:** Reduced visibility.
   - **Error Message:** Internal only.
   - **Recovery:** Fall back to logs; alert on missing metrics.

### Validation Rules
- Drift events require minimum sample size; otherwise mark as N/A.

### Boundary Conditions
- Monitoring must not leak tenant data between customers; aggregate carefully.

---

## Test Cases

### Unit Tests
- [ ] Drift computation logic for synthetic distributions.
- [ ] Minimum sample gating behavior.

### Integration Tests
- [ ] End-to-end metric emission from API and worker pipeline.
- [ ] Drift job produces events for simulated distribution changes.

### E2E Tests
- [ ] Regression: deploy a change that shifts score distributions and confirm alert triggers (staging).

### Performance Tests
- [ ] Drift jobs run within scheduled windows and do not overload the system.

### Security Tests
- [ ] Tenant-scoped monitoring endpoints enforce authorization.

---

## UI/UX Considerations

### User Interface Changes
If console exists:
- Monitoring dashboard tab for managers (tenant-scoped).
- Model version timeline with notable drift events.

### User Experience Flow
Managers see high-level trends; operators can drill into specific metrics and logs.

### Accessibility Requirements
Charts must have legends and text alternatives.

### Mobile/Responsive Considerations
Dashboards are desktop-first; ensure basic readability on smaller screens.

---

## Security & Privacy

### Authentication Requirements
Monitoring views require authenticated access; internal ops views are restricted.

### Authorization Rules
Tenant-scoped access for customer dashboards; internal-only global views.

### Data Privacy
Do not store raw images in monitoring; use derived metrics and summaries.

### Audit Logging
Audit access to monitoring dashboards and exports (if any).

---

## Performance Considerations

### Expected Load
Continuous metric ingestion; periodic drift computations.

### Performance Requirements
Telemetry overhead must be low; drift jobs should be batch and bounded.

### Optimization Strategies
Downsample metrics where appropriate; batch drift computations.

---

## Monitoring & Observability

### Metrics to Track
- API: request rate, error rate by code, latency p50/p95/p99.
- Pipeline: queue depth, worker utilization, stage latency.
- Models: inference latency, error rate, score distributions.
- Outcomes: override rate, confirmed false positives/negatives (when available).
- OCR: field extraction success rate, OCR confidence distribution by workflow.
- Provenance: present/verified rates (informational), verification failure rates.
- Replay: exact/near match rates and shifts (possible organized fraud spikes).
- Localization: mask/heatmap generation rate, region coverage, and (where labels exist) localization quality trends.

### Alerts
- SLO breach alerts (latency/error).
- Drift severity warnings/critical.
- Spike in "insufficient evidence" rate.

### Logging
Correlate logs with request_id/analysis_id for investigations.

---

## Rollout Plan

### Phases
1. **Phase 1:** Basic service health dashboards and alerts.
2. **Phase 2:** Drift jobs and tenant-scoped dashboards; weekly reports.

### Feature Flags
- Enable drift jobs per tenant/workflow.

### Rollback Strategy
Disable drift jobs if noisy; keep core health monitoring.

---

## Open Questions

- [ ] What drift metrics are most predictive for early pilots (signal drift vs. model score drift vs. outcome drift)?
- [ ] What alerting channels and on-call expectations are required for pilot customers?

---

## References

- PRD: `PRD.md`
- Related: `features/feedback-and-labeling.md`, `features/ai-generated-and-edited-image-detection.md`
