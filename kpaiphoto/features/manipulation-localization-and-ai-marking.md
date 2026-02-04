# Manipulation Localization and AI Marking (Exact Edited Region)

**Status:** Draft
**Priority:** Critical
**Owner:** KaiDetect ML + Engineering
**Created:** 2026-01-31
**Last Updated:** 2026-01-31

---

## Overview

### Summary
Produce **exact edited-region localization** for tampered images (pixel mask + regions) and produce **global AI-generation** classification for fully synthetic images, with calibrated probabilities and human-readable explanations.

### Key Concepts (Plain Language)
- **Mask**: an image-sized map marking which pixels are likely edited (1) vs. unedited (0).
- **Heatmap**: a softer map (0..1) showing "how suspicious" each pixel/patch is.
- **Bounding box**: a rectangle around a suspicious region (useful when masks are noisy).
- **Calibration**: converting raw model scores into real probabilities you can trust (e.g., 0.90 really means ~90% on validation data).

### Facts vs Inferences (No-Ambiguity)
- Localization outputs (mask/heatmap/boxes) are **inferences**, never "proof".
- KaiDetect must attach `evidence_grade` and must not output pixel-precise masks when the grade is low (E/D).

### Problem Statement
Fraud ops teams need more than "tampered: yes/no". They need to see *where* the tampering is (expiry date digits, label area, worms/rot insertion region) to trust decisions, train analysts, and defend outcomes. For fully AI-generated images, there may be no single edited region; instead we need a global "synthetic likelihood" and a “most suspicious areas” heatmap for explainability.

### Goals
- Output pixel/region localization with confidence for tampered images.
- Output global AI-generation probability for fully synthetic images.
- Provide explainable, probable explanations and caveats (glare, compression, screenshot laundering).

### Non-Goals
- Perfect pixel masks for every case. When evidence is weak, return `insufficient_evidence` or low-confidence localization.
- Identify the exact generative model/tool used (best-effort only).

---

## User Stories

### Primary User Story
**As a** fraud analyst
**I want to** see exactly which part of the image appears edited and how confident we are
**So that** I can make quick, defensible decisions and request the right follow-up proof.

### Additional User Stories
- As a risk manager, I want to calibrate thresholds so "auto actions" only happen at extremely high confidence.
- As an ML engineer, I want localization metrics (IoU/overlap) and robust regression tests across laundering transformations.

---

## Functional Requirements

### Core Outputs (Contract)
The analysis result must be able to include:

1) **Class probabilities (calibrated)**
```json
{
  "probabilities": {
    "clean": 0.03,
    "tampered": 0.94,
    "ai_generated": 0.01,
    "ai_edited": 0.02
  }
}
```

2) **Localization (when tampering/AI-edit likely)**
- `tamper_heatmap` (0..1 grid) and/or
- `tamper_mask` (binary) and/or
- `suspect_regions` (boxes) with region confidence.

3) **Explainability**
- `reason_codes` + `explanations` (plain language)
- `probable_alternatives` (things that could explain the artifact without fraud)
- `caveats` (why confidence is reduced)

Example explainability payload:
```json
{
  "explainability": {
    "reason_codes": [
      "JPEG_RECOMP_LOCAL_INCONSISTENT",
      "NOISE_RESIDUAL_MISMATCH_ROI"
    ],
    "explanations": [
      {
        "title": "Local recompression inconsistency",
        "what_we_saw": "The highlighted region compresses differently than the surrounding label area.",
        "why_it_matters": "Edits followed by resaving often change compression behavior locally.",
        "where": { "x": 120, "y": 260, "w": 180, "h": 80 }
      },
      {
        "title": "Noise texture mismatch",
        "what_we_saw": "The highlighted region is smoother than nearby text/label pixels.",
        "why_it_matters": "Real camera noise is usually consistent; edits often disrupt it.",
        "where": { "x": 120, "y": 260, "w": 180, "h": 80 }
      }
    ],
    "probable_alternatives": [
      {
        "title": "Heavy messaging-app compression",
        "when_it_applies": "If the image was sent via WhatsApp/Telegram and heavily recompressed.",
        "how_to_disambiguate": "Request the original photo from the camera roll, or a retake."
      },
      {
        "title": "Glare/reflection on packaging",
        "when_it_applies": "If the label region has shiny reflections that alter texture/edges.",
        "how_to_disambiguate": "Request a retake from a different angle with diffuse light."
      }
    ],
    "caveats": [ "heavy_compression" ]
  }
}
```

### Output Shapes and Storage
Because masks/heatmaps can be large:
- Support **compressed representations**:
  - downsampled heatmaps (e.g., 64x64 or 128x128) + scale/offset
  - `mask_rle` (run-length encoding)
  - artifact references (`overlay_ref`) when retention allows
- Always include at least one lightweight representation in API results (e.g., suspect boxes + top reasons).

Coordinate space rules (to avoid integration bugs):
- All `where` boxes are in **original image pixel coordinates** (after decode, before any downscaling), unless explicitly marked otherwise.
- If inference runs on a resized tensor, store the resize transform so masks/heatmaps can be mapped back exactly.
- Support multiple disjoint regions (edits often appear in more than one place).

### Acceptance Criteria
- [ ] For known tampering datasets with ground-truth masks, localization meets target overlap (workflow-defined) and does not regress between releases.
- [ ] If the system returns `likely_tampered` or `likely_ai_edited`, it must also return at least one of: mask/heatmap/regions.
- [ ] If the system returns `likely_ai_generated`, it must return a global probability and explainability drivers; a "saliency/attention" heatmap is optional but recommended to help reviewers understand what the model reacted to (even if there is no single edited region).
- [ ] If evidence is weak, return `insufficient_evidence` rather than hallucinating a precise edit location.
- [ ] If a mask is returned, it must include a `mask_confidence` and a `mask_quality` indicator (e.g., "high|medium|low") so downstream systems know whether to trust pixel-precision.

Localization metrics (what "good" means):
- **IoU / overlap** on labeled masks (for segmentation-based outputs).
- **Region recall**: % of true edited regions that intersect at least one predicted region.
- **False localization rate**: how often we highlight a region on clean images.
- **Stability under laundering**: localization should degrade by reducing confidence, not by confidently highlighting wrong areas.

---

## Technical Implementation

### Architecture Overview (Hybrid: OpenCV + ML)
Localization comes from combining:

1) **Deterministic evidence maps (OpenCV / classic forensics)**
- recompression inconsistency maps (ELA-style deltas)
- noise residual mismatch maps
- copy-move match maps
- edge/halo anomaly maps
- resampling artifact maps

2) **ML localization**
- Patch-based classifier producing a suspiciousness grid (weakly supervised)
- Segmentation model (e.g., U-Net style) trained on tamper masks
- Optional multi-task model: classification + localization jointly

3) **Fusion**
- Combine multiple maps into a final heatmap:
  - weighted fusion (initially)
  - later: learned fusion (e.g., scikit-learn logistic regression / gradient boosting over map statistics + rule outputs)

### Calibration (scikit-learn friendly)
Calibrate probabilities per workflow/domain using:
- isotonic regression or Platt scaling
- separate calibrators per output head (tamper vs ai-gen vs ai-edit)
- maintain `calibration_version` and store calibration curves used

### Data Requirements
To deliver "exact region", we need labeled masks. Sources:
- curated real fraud cases (with analyst-confirmed regions)
- synthetic augmentation: generate tampered masks using controlled transforms (copy-move, text overlay, splicing) to bootstrap training (OpenCV-based)

---

## Integration Points

### Existing Features
- **Forensics Signal Extraction:** produces reusable features and some evidence maps.
- **Forensics Rule Engine and Rule Library:** provides reason codes and ROI hints that help localization focus.
- **OCR and Structured Field Consistency:** provides field ROIs (expiry dates/amounts) to focus localization where the fraud usually happens.
- **Scoring, Decisioning, and Routing:** consumes calibrated probabilities and confidence.
- **Evidence Reporting and Explainability:** renders overlays and explanations.
- **Adversarial Evaluation Suite:** regression tests localization across laundering transforms.
- **Reason Code Taxonomy and Explanation Library:** ensures localization-driven reason codes render consistently and safely.

---

## Edge Cases & Error Scenarios

### Edge Cases
1. **Fully AI-generated image**
   - **Behavior:** no single edited region; return global `ai_generated` probability plus a “most suspicious areas” heatmap (optional) and caveats.

2. **Tiny or blurry images**
   - **Behavior:** return `insufficient_evidence` or low-confidence localization; recommend follow-up proof.

3. **Glare / reflections / curved packaging**
   - **Behavior:** can create false “edge/gradient anomalies”; must appear as probable alternative explanation in the report.

### Error Scenarios
1. **Mask generation disabled by retention policy**
   - **Behavior:** return boxes + textual reasons; store no overlays if policy forbids.

---

## Test Cases

### Unit Tests
- [ ] Mask encoding/decoding (RLE) correctness.
- [ ] Heatmap downsampling and coordinate transforms correctness.

### Integration Tests
- [ ] Expiry-date edit set produces localization overlapping the expiry ROI.
- [ ] Copy-move set produces regions around duplicated patches.
- [ ] Screenshot-laundered set reduces confidence and increases caveats.

### Regression Tests
- [ ] Localization non-regression across rule/library/model updates (IoU/overlap + false localization rate).

---

## Monitoring & Observability

### Metrics to Track
- Localization coverage rate (how often mask/regions are produced when tampering is flagged).
- Localization confidence distribution.
- "False localization" signals from analyst feedback (flagged but region incorrect).

---

## References

- PRD: `PRD.md`
- Forensics guide: `photo_forensics.md`
