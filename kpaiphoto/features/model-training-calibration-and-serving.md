# Model Training, Calibration, and Serving (Production ML Stack)

**Status:** Draft
**Priority:** High
**Owner:** KaiDetect ML Ops
**Created:** 2026-01-31
**Last Updated:** 2026-01-31

---

## Overview

### Summary
Define how KaiDetect trains, calibrates, versions, serves, and rolls back ML models used for AI-generation detection, AI-edit detection, and manipulation localization, with strict regression gates and workflow-specific probability calibration.

### Problem Statement
To hit “99%+ decision quality” in production, models must be:
- trained on representative data (per domain),
- calibrated into reliable probabilities,
- monitored for drift,
- and safely rolled out with rollbacks and non-regression tests.

### Goals
- Provide a repeatable training and evaluation pipeline.
- Provide calibrated probabilities per domain/workflow.
- Provide safe model release and rollback mechanisms.

### Non-Goals
- Build a bespoke ML platform from scratch. Start minimal and add rigor.

---

## User Stories

### Primary User Story
**As an** ML engineer
**I want to** ship a new model version safely with strong evaluation gates
**So that** production performance does not regress and customers trust the outputs.

### Additional User Stories
- As a risk manager, I want stable behavior with explicit versioning and evidence.
- As a privacy stakeholder, I want clear controls over training data usage.

---

## Functional Requirements

### Core Functionality
- **Model registry**
  - store model artifacts + metadata
  - store evaluation reports and slice metrics
  - store rollout state (shadow/canary/active)
- **Calibration**
  - per-workflow probability calibration (Platt/isotonic)
  - store calibration version and mapping
- **Serving**
  - scalable inference with timeouts and graceful degradation
  - batch inference for async pipelines
  - deterministic output schema
- **Release gates**
  - block releases on regression suite failures
  - enforce minimum sample sizes and CI thresholds

### Acceptance Criteria
- [ ] Every production model has a unique `model_version` with a stored evaluation report.
- [ ] Probabilities returned are calibrated and tracked per workflow.
- [ ] Rollout supports shadow mode and canary by tenant/workflow.
- [ ] Rollback is a config flip (no redeploy required).

---

## Technical Implementation

### Architecture Overview
Training pipeline produces model artifacts and evaluation reports. Calibration pipeline fits and stores calibrators. Serving layer loads a specific model+calibrator bundle per workflow, runs inference, then outputs probabilities + optional localization maps.

### Components Affected
- **Training Jobs:** offline training runs.
- **Evaluation Jobs:** compute slice metrics and regression comparisons.
- **Calibration Jobs:** fit calibrators and store mappings.
- **Inference Service:** online serving of models.
- **Config/Registry:** selects active versions per tenant/workflow.

### Data Model Changes
```text
models
  - model_family: string
  - model_version: string
  - created_at: timestamp
  - artifact_ref: string
  - eval_report_ref: string

calibrators
  - calibrator_id: string
  - model_version: string
  - workflow: string
  - calibrator_type: enum('platt','isotonic')
  - artifact_ref: string
  - created_at: timestamp
```

---

## Integration Points

### Existing Features
- **Adversarial Evaluation and Regression Suite:** provides release gates and laundering transforms.
- **Monitoring, Drift, and Alerting:** tracks score distributions and outcome regressions.
- **Privacy, Retention, and Audit Controls:** governs training usage of customer images.
- **Manipulation Localization and AI Marking:** consumes served outputs and exposes them to evidence reporting.

---

## Edge Cases & Error Scenarios

### Edge Cases
1. **Domain shift**
   - **Handling:** detect via drift; route to review; prioritize new data collection and retraining.

### Error Scenarios
1. **Inference unavailable**
   - **Handling:** fall back to rules-first decisioning; reduce confidence; add caveat.

---

## Test Cases

### Integration Tests
- [ ] Canary model version matches expected output schema.
- [ ] Calibration improves probability reliability on validation slices.

### Regression Tests
- [ ] Model release blocked if precision at action threshold drops below required level.

---

## References

- PRD: `PRD.md`
- Related: `features/adversarial-evaluation-and-regression-suite.md`

