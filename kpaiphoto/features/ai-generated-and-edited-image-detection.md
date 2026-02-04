# AI-Generated and Edited Image Detection

**Status:** Draft
**Priority:** High
**Owner:** KaiDetect ML
**Created:** 2026-01-31
**Last Updated:** 2026-01-31

---

## Overview

### Summary
Detect fully AI-generated images and partially AI-edited regions (inpainting/outpainting/splicing) with calibrated confidence, and expose the result in a way that supports safe operational routing and evidence-based review.

### Facts vs Inferences (No-Ambiguity)
AI-generation and AI-edit detection are **always probabilistic**. The system must:
- return calibrated probabilities,
- attach an evidence grade (A/B/C/D/E),
- and provide explainability artifacts when the model influences decisions.

### Positioning (Rules + ML Together)
KaiDetect should ship with a strong deterministic forensics baseline. ML-based AI-generation/AI-edit detection runs **alongside** that baseline:
- as an additional signal for higher coverage,
- as a second opinion when rules are uncertain,
- and as a way to catch fully synthetic images where classic forensics can be ambiguous.

### Problem Statement
Fraud actors can generate convincing "proof" images or subtly edit specific regions (expiry date, label text, product condition) using modern AI tools. Traditional metadata checks are unreliable, and purely manual review does not scale. We need robust AI generation/editing detection that degrades gracefully when evidence is weak and can be combined with pixel forensics signals.

### Goals
- Classify images into meaningful operational buckets (likely clean, likely AI-generated, likely AI-edited/tampered, insufficient evidence).
- Provide calibrated confidence for use in threshold-based decisioning.
- Produce localized evidence (suspect regions) when partial editing is detected.

### Non-Goals
- Attribute the exact tool/model used to generate the image (best-effort only).
- Guarantee detection against all future model families without continuous updates.

---

## User Stories

### Primary User Story
**As a** fraud analyst
**I want to** know whether an image is likely fully synthetic or partially AI-edited, with evidence highlights
**So that** I can route the case appropriately and defend the decision.

### Additional User Stories
- As a risk manager, I want configurable thresholds for different workflows (refund vs. compliance).
- As an ML engineer, I want clear evaluation slices and regression gates before shipping new model versions.

---

## Functional Requirements

### Core Functionality
Given an image (and optional domain context), the system outputs:
- `ai_generation_score` (0..1): likelihood the image is fully synthetic.
- `ai_edit_score` (0..1): likelihood the image contains AI-edited regions.
- `suspect_regions` (optional): bounding boxes or coarse masks for likely edited areas.
- `confidence` and uncertainty indicators (including "insufficient evidence" path).

It should also be able to output a **localization heatmap/mask** (or provide inputs to the localization feature), so we can return the exact edited section when `ai_edit_score` is high.

### User Flow
1. Analysis pipeline passes normalized image to detection stage.
2. Detection stage produces scores and (optional) region localization.
3. Decisioning stage fuses these results with forensics signals to produce a final decision and recommended action.
4. Evidence reporting includes the relevant signals and highlights.

### Acceptance Criteria
- [ ] Output includes both "fully generated" and "partially edited" likelihoods (or a documented equivalent).
- [ ] Confidence is calibrated on in-domain evaluation sets and tracked per model version.
- [ ] The system can output `insufficient_evidence` when input quality/laundering makes detection unreliable.
- [ ] Suspect regions are included when partial editing is likely (best-effort; may be empty if not supported).
- [ ] Model versions are explicitly returned in analysis results.
- [ ] When the model strongly influences a decision, provide at least one explainability artifact:
  - a patch/region heatmap (preferred), and/or
  - top contributing features/signals (frequency/noise/compression cues), and
  - plain-language explanations suitable for an analyst report.

---

## Technical Implementation

### Architecture Overview
Run one or more detectors (model-based and/or heuristic) to estimate AI generation and AI editing likelihood, and (where possible) to localize edited regions. Combine with forensic signals for robustness. Emit a stable output schema consumed by decisioning and reporting.

Recommended composition:
- **Global AI-generation classifier** (answers: "is the whole image synthetic?")
- **AI-edit detector + localizer** (answers: "is any region edited and where?")
- **Calibrator** (scikit-learn style) to turn scores into reliable probabilities
- **Uncertainty/quality gates** (blur, heavy recompression, screenshot/recapture) to reduce overconfidence

### Components Affected
- **Model Inference Service:** runs detectors and returns scores/regions.
- **Feature Store (logical):** consumes forensic features when used for fusion.
- **Model Registry:** tracks versions, evaluation metrics, and rollout state.
- **Evaluation Pipeline:** produces regression gates and calibration curves.

### Data Model Changes
```text
model_outputs
  - analysis_id: string
  - model_family: string (e.g., "ai-gen-detector")
  - model_version: string
  - outputs_json: json (scores, regions, calibration info)
  - created_at: timestamp
```

### API Changes
No direct public endpoints required beyond surfacing results in `GET /v1/analyses/{id}`.

### Dependencies
- GPU/accelerators (optional but likely needed for latency at scale).
- A model registry/release process (even if lightweight initially).
- OpenCV-based preprocessing (normalization, frequency transforms, noise residuals) as optional model inputs.

---

## Integration Points

### Existing Features
- **Forensics Signal Extraction:** depends on signals to reduce false positives/negatives under laundering and to support evidence.
- **Decisioning, Thresholds, and Routing:** depends on calibrated scores to map into actions safely.
- **Evidence Reporting and Explainability:** integrates to show "why" (e.g., suspicious region highlights and top contributing factors).
- **Manipulation Localization and AI Marking:** integrates for mask/heatmap outputs and for standardizing "exact edited region" artifacts.
- **Provenance and Watermark Verification:** provides optional positive signals that content is AI-generated/edited when asserted/verifiable (when present).

### Affected Workflows
- Automated routing decisions in refund/claims flows.
- Audit-ready reporting in compliance workflows.

### Backward Compatibility
- Model outputs are versioned and additive.
- If region localization is unavailable, return empty `suspect_regions` with notes (do not omit fields silently).

---

## Edge Cases & Error Scenarios

### Edge Cases
1. **Heavily recompressed / screenshot inputs**
   - **Scenario:** Upload transformations blur model fingerprints.
   - **Expected Behavior:** Lower confidence; avoid confident misclassification.
   - **Handling:** Return `insufficient_evidence` or reduced confidence with notes.

2. **Legitimate synthetic content**
   - **Scenario:** Marketing images, rendered product images, or edited collages that are not fraudulent.
   - **Expected Behavior:** Still detect as synthetic/edited, but decisioning should route safely and allow customer policy to handle.
   - **Handling:** Ensure recommended action is not punitive by default; include reason codes for analyst context.

3. **AI-generated images postprocessed to look like phone photos**
   - **Scenario:** Attacker adds fake noise, blur, and compression to mimic camera pipelines.
   - **Expected Behavior:** Avoid single-fingerprint dependence; combine spatial + frequency + noise cues and calibrate uncertainty.
   - **Handling:** Fuse with classic forensics and laundering indicators; prefer "route to review" for borderline cases.

### Error Scenarios
1. **Inference timeout**
   - **Trigger:** Model inference exceeds time budget.
   - **User Impact:** Reduced evidence; analysis may fall back to forensics-only decision.
   - **Error Message:** Not user-facing; surfaced as "some checks unavailable."
   - **Recovery:** Retry async; degrade gracefully.

2. **Model unavailable**
   - **Trigger:** Inference service returns 503.
   - **User Impact:** Analysis result may be incomplete.
   - **Error Message:** "Some checks are temporarily unavailable. Please retry."
   - **Recovery:** Auto-retry; alert on sustained failures.

### Validation Rules
- Enforce max input size/resolution for inference service.
- Validate output schema (scores always present, 0..1 bounds).

### Boundary Conditions
- When evidence is weak, prefer conservative routing (review/request more proof) over punitive actions.

---

## Test Cases

### Unit Tests
- [ ] Output schema validation (scores bounded, required fields present).
- [ ] Confidence/calibration metadata is attached for the correct model version.

### Integration Tests
- [ ] Known synthetic set -> `ai_generation_score` above threshold.
- [ ] Known inpainted set (expiry date edits) -> `ai_edit_score` above threshold and suspect regions overlap ROI.
- [ ] Screenshot-laundered set -> reduced confidence or insufficient evidence outcome.

### E2E Tests
- [ ] Submit image -> verify final analysis includes model version + scores + evidence summary.

### Performance Tests
- [ ] Inference p95 latency meets budget for expected batch size and concurrency.

### Security Tests
- [ ] Tenant isolation: ensure models do not leak cross-tenant artifacts in logs.
- [ ] Verify that no raw image content is logged by inference service.

---

## UI/UX Considerations

### User Interface Changes
Evidence view should differentiate:
- "Likely fully synthetic" vs. "Likely edited region(s)"
- Confidence and caveats
- Highlight regions when available

### User Experience Flow
Analyst sees: classification, confidence, and a short explanation. Clicking expands to region highlights and corroborating forensic signals.

### Accessibility Requirements
Provide textual descriptions for region highlights and confidence caveats.

### Mobile/Responsive Considerations
Region highlight viewer supports zoom/pan and small screens.

---

## Security & Privacy

### Authentication Requirements
Handled by API feature.

### Authorization Rules
Model outputs are tenant-scoped via analysis_id/tenant_id linkage.

### Data Privacy
Model training usage of customer data must be explicitly configured and audited.

### Audit Logging
Log model version used for each analysis and any model rollout changes.

---

## Performance Considerations

### Expected Load
Same as image analysis volume; potential GPU bottleneck under high QPS.

### Performance Requirements
- Total analysis latency contribution from this stage must fit within overall SLA.

### Optimization Strategies
- Batch inference where possible (async mode).
- Use resolution-aware inference to avoid wasting compute.

---

## Monitoring & Observability

### Metrics to Track
- Score distributions over time (ai_generation_score, ai_edit_score).
- Model latency and error rates.
- Drift signals: changes in score distributions or confidence rates.

### Alerts
- Model inference error rate > 2% for 10 minutes.
- Sudden shift in "insufficient evidence" rate (possible pipeline regression or new laundering tactic).

### Logging
Store anonymized summary stats; avoid logging raw images or sensitive content.

---

## Rollout Plan

### Phases
1. **Phase 1:** Deploy initial detectors in shadow mode; evaluate against labeled customer data.
2. **Phase 2:** Enable decisioning thresholds for routing; add region localization for key domains (expiry date ROI).

### Feature Flags
- Enable/disable AI generation detector, AI edit detector, region localization.

### Rollback Strategy
- Roll back model version pointer in registry.
- Fall back to forensics-only decisioning if inference is unstable.

---

## Open Questions

- [ ] Which domains require region localization as a hard requirement (e.g., expiry date) vs. optional?
- [ ] What is the initial acceptable tradeoff between "insufficient evidence" rate and false positives?

---

## References

- PRD: `PRD.md`
- Related: `features/forensics-signal-extraction.md`, `features/analysis-api.md`
