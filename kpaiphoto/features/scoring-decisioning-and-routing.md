# Scoring, Decisioning, and Routing

**Status:** Draft
**Priority:** Critical
**Owner:** KaiDetect Engineering + Product
**Created:** 2026-01-31
**Last Updated:** 2026-01-31

---

## Overview

### Summary
Convert raw signal/model outputs into calibrated risk scores and safe operational actions (allow, route to review, request more proof, block) with tenant- and workflow-specific thresholds and auditability.

### Key Concepts (Plain Language)
- **Rule**: a deterministic check like "noise in the expiry-date region doesn't match the rest of the label."
- **Reason code**: a stable identifier for *why* something was flagged (e.g., `NOISE_RESIDUAL_MISMATCH_ROI`).
- **Threshold**: a configurable cutoff that maps a risk score into an action (review vs. allow).
- **Confidence**: how strong/reliable the evidence is (lower when image is tiny, blurry, or heavily recompressed).
- **Evidence grade (A/B/C/D/E)**: the explicit reliability grade that controls what language/actions are allowed (see `features/signal-reliability-and-evidence-grading.md`).

### Problem Statement
Customers do not want raw model scores; they need stable, configurable decisions aligned to different risk tolerances and error costs. A single fixed threshold cannot serve both "refund routing" and "compliance investigation" workflows.

### Goals
- Produce a single `decision` object per analysis that is explainable and auditable.
- Support per-tenant/per-workflow threshold configuration and safe defaults.
- Separate scoring (risk) from policy (customer action) while still enabling routing recommendations.

### Non-Goals
- Automatically enforce customer policies without explicit configuration and opt-in.
- Hide uncertainty; the system must surface low-evidence outcomes.

---

## User Stories

### Primary User Story
**As a** risk manager
**I want to** configure thresholds per workflow and understand how they affect outcomes
**So that** we can reduce fraud without causing unacceptable false denials.

### Additional User Stories
- As a fraud analyst, I want "insufficient evidence" outcomes to route to a clear next step (request more proof).
- As an engineer, I want decision outputs to be stable and versioned for audit and debugging.

---

## Functional Requirements

### Core Functionality
Decisioning consumes:
- forensic signals (from signal extraction),
- rule evaluations (triggered rules + strengths + categories),
- optional model outputs (AI generation/editing, tampering likelihood),
- domain pack outputs (ROI checks, specialized signals),
 - optional provenance verification summaries,
 - optional replay detection matches,
and produces:
- `risk_score` (0..1),
- `label` (clean/tampered/ai_generated/insufficient_evidence),
- `confidence`,
- `recommended_action`,
- and `reason_codes` (top drivers) for evidence reporting.
It should also expose **calibrated class probabilities** when available:
- `P(clean)`, `P(tampered)`, `P(ai_generated)`, `P(ai_edited)`
so customers can choose their own thresholds and audit decisions over time.

For the **rules-first MVP**, the primary score is derived from the rule engine:
- corroboration across independent categories increases confidence
- laundering/quality flags reduce confidence and may force `insufficient_evidence`
- optional ML scores (Phase 2) are fused as additional evidence, not as the sole basis

Decisioning must support:
- multiple decision "modes" per workflow (flag-only vs. block/auto-action),
- conservative defaults,
- and explicit handling of uncertainty.

### User Flow
1. Admin configures workflow profiles and thresholds (per tenant).
2. For each analysis, decisioning selects the workflow profile.
3. Decisioning computes score, label, and recommended action.
4. Evidence reporting uses the decision output to render explanations.

### Acceptance Criteria
- [ ] Decision output includes `risk_score`, `label`, `confidence`, `recommended_action`, and `reason_codes`.
- [ ] Decision output includes an explicit `evidence_grade` (A/B/C/D/E) as defined in `features/signal-reliability-and-evidence-grading.md`.
- [ ] Thresholds are configurable per tenant and workflow, with sane defaults.
- [ ] "Insufficient evidence" is a first-class outcome and is not treated as "clean."
- [ ] All decisions include `decision_version` and reference the `model_version`/`signal_schema_version`.
- [ ] Configuration changes are audited and can be rolled back.

---

## Technical Implementation

### Architecture Overview
Decisioning is a deterministic stage that takes a structured set of inputs and produces a decision using a versioned decision function. It can be implemented as a rules + calibrated fusion layer (e.g., weighted signals, logistic calibration, or stacking) as long as it is versioned and testable.

### Components Affected
- **Decision Engine:** computes risk and labels; attaches reason codes.
- **Config Service:** stores per-tenant workflow profiles and thresholds.
- **Audit Log:** records configuration changes and active versions.
- **API Payload Builder:** includes decision output in result schema.

### Data Model Changes
```text
workflow_profiles
  - tenant_id: string
  - workflow: string
  - mode: enum('flag_only','recommended_actions','auto_block_enabled')
  - thresholds_json: json
  - weights_json: json (optional)
  - decision_version: string
  - updated_at: timestamp
```

Suggested additional fields for rule-based decisioning:
```text
  - rule_library_version: string
  - corroboration_requirements_json: json
```

### API Changes
No new public endpoints required initially; configuration can be managed via an internal admin API/console if needed.

### Dependencies
- A calibration/evaluation process that produces threshold recommendations per domain.

---

## Integration Points

### Existing Features
- **Forensics Signal Extraction:** provides inputs and reason drivers.
- **Forensics Rule Engine and Rule Library:** provides triggered rules, categories, and reason codes for rules-first scoring.
- **AI-Generated and Edited Image Detection:** provides generation/edit likelihood scores.
- **Domain-Specific Fraud Checks:** provides workflow-specific signals and presets.
- **Evidence Reporting and Explainability:** consumes `reason_codes` and decision details.
- **Analysis API:** exposes decision object to customers.
- **Provenance and Watermark Verification:** provides positive integrity signals (when present).
- **Replay Attack Detection and Image Fingerprinting:** provides reuse evidence signals.

### Affected Workflows
- Refund/claims decision routing.
- Compliance escalation routing.

### Backward Compatibility
- Decision output is additive and versioned; keep field names stable within `/v1`.
- If decision function changes materially, bump `decision_version` and retain old behavior for older configs where needed.

---

## Edge Cases & Error Scenarios

### Edge Cases
1. **Conflicting signals**
   - **Scenario:** Forensics indicates tampering while AI generation detector indicates clean (or vice versa).
   - **Expected Behavior:** Decisioning fuses signals and expresses uncertainty.
   - **Handling:** Use reason codes to show conflict; consider "route to review" instead of block.

2. **Missing inputs**
   - **Scenario:** Some detectors time out or are disabled.
   - **Expected Behavior:** Decisioning still runs with available signals and reduces confidence.
   - **Handling:** Add reason code: "some checks unavailable."

### Error Scenarios
1. **Invalid workflow configuration**
   - **Trigger:** Threshold config missing required values.
   - **User Impact:** Analysis may fail or default to safe mode.
   - **Error Message:** "Workflow configuration error. Please contact support."
   - **Recovery:** Fallback to safe default profile; alert operators.

### Validation Rules
- Threshold values must be within [0,1].
- Workflow profile must include explicit handling for insufficient evidence.

### Boundary Conditions
- For auto-action workflows, require stricter thresholds than for review routing.

---

## Test Cases

### Unit Tests
- [ ] Deterministic decisions for fixed inputs and version.
- [ ] Threshold boundary tests (just below/above threshold).
- [ ] Missing-input handling reduces confidence and avoids punitive outcomes.

### Integration Tests
- [ ] Known expiry-date edits route to review/block based on configured profile.
- [ ] Known clean images route to allow with low risk score.
- [ ] Low-quality images produce insufficient evidence outcome and request-more-proof recommendation.

### E2E Tests
- [ ] Full pipeline returns decision with correct versions and reason codes.

### Performance Tests
- [ ] Decisioning stage adds negligible latency (< 10ms p95).

### Security Tests
- [ ] Config changes require admin authorization; audit logs are immutable.

---

## UI/UX Considerations

### User Interface Changes
If a console exists:
- show workflow profiles and threshold settings,
- show predicted impact (flag rate) based on recent data,
- and show reason codes for decisions.

### User Experience Flow
Risk managers can adjust thresholds with guardrails and see how it affects routing, then roll back if needed.

### Accessibility Requirements
Configuration UI should include clear labels, numeric inputs, and explanations.

### Mobile/Responsive Considerations
N/A for configuration-heavy screens, but basic viewing should work on smaller screens.

---

## Security & Privacy

### Authentication Requirements
Admin access required to modify profiles; read-only roles for analysts.

### Authorization Rules
Tenant admins can only modify their own profiles.

### Data Privacy
Threshold changes do not require storing additional sensitive data.

### Audit Logging
Record: before/after config, actor identity, time, and reason (optional).

---

## Performance Considerations

### Expected Load
Runs for every analysis; must be lightweight and deterministic.

### Performance Requirements
Minimal incremental latency; must not become a bottleneck.

### Optimization Strategies
Cache workflow profile lookups; compile decision function per version.

---

## Monitoring & Observability

### Metrics to Track
- Decision distribution by workflow (allow/review/request/block).
- Flag rate changes after config updates.
- Confidence distribution and insufficient evidence rate.

### Alerts
- Sudden spike in block rate or insufficient evidence rate.

### Logging
Log decision outputs with versions (no raw images).

---

## Rollout Plan

### Phases
1. **Phase 1:** Flag-only mode with conservative review routing.
2. **Phase 2:** Add optional automation modes with stricter thresholds and customer opt-in.

### Feature Flags
- Enable auto-actions per workflow.
- Enable new decision versions per tenant (canary).

### Rollback Strategy
- Revert workflow profile to last known good config.
- Roll back decision version pointer.

---

## Open Questions

- [ ] What are the default thresholds for each workflow in the initial pilots?
- [ ] Which reason codes are required for customers to trust and operationalize decisions?

---

## References

- PRD: `PRD.md`
- Related: `features/analysis-api.md`, `features/forensics-signal-extraction.md`
- Evidence grading policy: `features/signal-reliability-and-evidence-grading.md`
