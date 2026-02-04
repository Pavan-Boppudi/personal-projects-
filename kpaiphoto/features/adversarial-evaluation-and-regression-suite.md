# Adversarial Evaluation and Regression Suite

**Status:** Draft
**Priority:** High
**Owner:** KaiDetect ML + Engineering
**Created:** 2026-01-31
**Last Updated:** 2026-01-31

---

## Overview

### Summary
Maintain a continuously expanding benchmark and regression suite that measures KaiDetect performance against real-world manipulations and laundering tactics, with slice-based reporting for domains (quick commerce, documents) and workflow thresholds.

### Problem Statement
Fraud adversaries adapt. Without a dedicated adversarial test suite, rule changes and model updates will regress silently, and "99% precision" targets will erode in production.

### Goals
- Create a benchmark dataset and transformation harness that mirrors attacker tactics.
- Gate releases of rules/models/thresholds on non-regression criteria.
- Provide slice-based evaluation and drift baselines for monitoring.

### Non-Goals
- Build a general-purpose data labeling platform; integrate with existing tools where needed.

---

## User Stories

### Primary User Story
**As an** engineer/ML owner
**I want to** run a standardized regression suite before releases
**So that** we do not ship accuracy regressions or brittle rules.

### Additional User Stories
- As a risk manager, I want to see performance by workflow and fraud pattern (expiry edits vs. defect insertion vs. document edits).
- As a compliance stakeholder, I want clear documentation of evaluation lineage and datasets used for claims.

---

## Functional Requirements

### Core Functionality
The suite supports:
- **Datasets**
  - clean/legit images
  - known tampered images (manual edits, copy-move, splicing)
  - laundering variants (re-encode, resize, crop, screenshot, recapture)
  - domain-specific sets: expiry-date edits, label edits, defect insertion, document field edits
- **Transformations**
  - recompress at different JPEG qualities
  - resize and resample
  - add blur/noise
  - screenshot simulation and recapture simulation (where feasible)
  - AI-detector evasion transforms (postprocessing): add camera-like noise, sharpen/blur, film grain, vignette, overlay text, aggressive downscale->upscale
- **Evaluation outputs**
  - precision/recall curves per workflow
  - confusion matrices per domain slice
  - rule hit-rate reports (which rules fire on which patterns)
  - "insufficient evidence" rate by input quality
  - localization metrics (IoU/region recall/false localization) on mask-labeled sets
  - OCR field extraction success and confidence distributions on field-heavy slices (expiry date, documents)

### Acceptance Criteria
- [ ] Every rule library release runs the regression suite with pass/fail gates.
- [ ] Evaluation reports are versioned and stored alongside the released rule/model versions.
- [ ] The suite supports slice-based reporting (domain pack, workflow, capture conditions).

---

## Technical Implementation

### Architecture Overview
A repeatable pipeline that:
1. Loads curated datasets (tenant-safe, with appropriate permissions).
2. Applies deterministic transformations to generate laundering variants.
3. Runs the KaiDetect pipeline (or a staged subset) with specific rule/model versions.
4. Produces reports and release gates.

### Components Affected
- **Dataset Registry:** dataset manifests and access controls.
- **Transformation Harness:** deterministic image transforms with seeded randomness.
- **Evaluator:** computes metrics, aggregates by slice, produces reports.
- **Release Gate:** CI/CD integration that blocks releases on failures.

### Data Model Changes
```text
evaluation_runs
  - run_id: string
  - artifact_version: string (rules/model/decision version)
  - dataset_version: string
  - config_snapshot: json
  - results_ref: string (stored report)
  - created_at: timestamp
```

### Dependencies
- Storage for datasets and reports.
- A mechanism to run offline evaluations (CI runners or scheduled jobs).

---

## Integration Points

### Existing Features
- **Forensics Rule Engine and Rule Library:** primary target of regression gates.
- **Scoring and Decisioning:** thresholds are evaluated by workflow.
- **Monitoring and Drift:** evaluation outputs define baselines and expected distributions.
- **Feedback and Labeling:** provides new labeled examples to expand datasets.

### Backward Compatibility
Evaluation reports are additive; keep stable metric naming over time.

---

## Edge Cases & Error Scenarios

### Edge Cases
1. **Low sample slices**
   - **Scenario:** Not enough examples for a slice (e.g., a rare packaging type).
   - **Expected Behavior:** Report as "insufficient samples" rather than overclaiming performance.

### Error Scenarios
1. **Dataset access denied**
   - **Trigger:** Permissions missing for a dataset.
   - **User Impact:** Evaluation cannot run.
   - **Error Message:** Internal: "Dataset access denied."
   - **Recovery:** Fix access controls; use synthetic transforms where possible.

### Validation Rules
- All evaluation runs must include dataset version and artifact versions.
- Reports must include sample counts per slice.

---

## Test Cases

### Unit Tests
- [ ] Transformation harness determinism (same seed -> same output hashes).
- [ ] Metric computation correctness on toy data.

### Integration Tests
- [ ] Regression run blocks a release when precision drops below threshold on expiry-date edits.
- [ ] Rule hit-rate report identifies which rules changed firing behavior between versions.

---

## Rollout Plan

### Phases
1. **Phase 1:** Minimal benchmark for expiry-date edits + laundering variants; rule regression gates.
2. **Phase 2:** Expand to defect insertion and document tampering sets; add model regression gates.

### Feature Flags
N/A (offline system), but gating thresholds should be configurable per workflow.

### Rollback Strategy
If a release regresses, roll back rule/model versions and re-run evaluations to confirm.

---

## References

- PRD: `PRD.md`
- Related: `features/forensics-rule-engine-and-rule-library.md`, `features/monitoring-drift-and-alerting.md`
