# Forensics Signal Extraction (Metadata + Pixel)

**Status:** Draft
**Priority:** Critical
**Owner:** KaiDetect Engineering
**Created:** 2026-01-31
**Last Updated:** 2026-01-31

---

## Overview

### Summary
Extract a comprehensive set of forensic signals from images (without depending on metadata) to detect tampering, AI editing, laundering, and inconsistencies that indicate manipulation.

### Key Concepts (Plain Language)
- **Pixel**: a photo is a grid of pixels (tiny squares). Each pixel stores color values.
- **RGB channels**: most photos store red/green/blue values per pixel.
- **JPEG**: a common format that compresses in 8x8 pixel blocks; edits + resaves often leave artifacts.
- **Noise**: natural camera grain; edited regions often have different noise/texture than the rest of the image.

### Problem Statement
Single-technique detection (e.g., EXIF checks or a single model) fails against modern attackers who can strip metadata, re-encode images, or use AI editing tools that leave subtle artifacts. KaiDetect needs robust, layered signals that remain useful across compression, resizing, and "photo-of-photo" scenarios.

### Goals
- Compute repeatable, testable forensic features from pixel data and (optionally) metadata.
- Produce interpretable signal outputs that can feed scoring and evidence reporting.
- Maintain resilience to common laundering transformations (resave, crop, resize, screenshot).
 - Precompute reusable features so a large rules library can run fast and consistently.

### Non-Goals
- Prove ground truth authenticity for every image (some cases must yield "insufficient evidence").
- Depend on camera-only sensor fingerprints (PRNU) as a hard requirement for MVP.

---

## User Stories

### Primary User Story
**As a** fraud analyst
**I want to** see evidence signals that indicate where an image may have been modified
**So that** I can make faster, more defensible decisions.

### Additional User Stories
- As a risk manager, I want signals to remain stable across typical customer upload transformations.
- As an ML engineer, I want signals that are versioned and reproducible for evaluation and debugging.

---

## Functional Requirements

### Core Functionality
Given a normalized image input, the system produces:
- a set of signal scores (0..1) with notes,
- optional per-pixel/region **evidence maps** for certain detectors (usable for exact edited-region marking),
- and a signal manifest used for downstream fusion and reporting.

Signal categories (initial set):
- **Metadata-derived** (best-effort): EXIF presence/consistency, software tags, timestamps plausibility.
- **Compression and recompression**: JPEG quantization inconsistencies, block artifact analysis, recompression likelihood.
- **Error-level style signals**: controlled recompression delta features (not necessarily an exposed "ELA image" but equivalent features).
- **Noise and texture consistency**: local noise residual uniformity, texture statistics, denoising artifacts.
- **Copy-move / cloning**: repeated patch detection (approximate, robust to small transforms).
- **Edge/gradient anomalies**: unnatural edge sharpness/haloing, gradient discontinuities.
- **Color/illumination consistency**: chroma anomalies, shading inconsistencies, local white balance shifts.
- **Resampling artifacts**: interpolation patterns indicating local scaling/warping.
- **Laundering classification**: screenshot/recapture likelihood heuristics (e.g., moire, screen subpixel patterns, banding).

Evidence maps (when enabled) should include references to:
- recompression delta / ELA-style maps (JPEG)
- noise residual maps
- copy-move match maps
- edge/halo anomaly maps
- color-space outlier maps (HSV/Lab)

Evidence map requirements:
- Maps must include the transform metadata needed to align them to the original image (scale, offsets).
- Maps must be generated deterministically for the same input + version.

### User Flow
1. Analysis pipeline normalizes the image (format, color space, size constraints).
2. Signal extraction runs a sequence of detectors to produce signal scores and (where applicable) maps.
3. Signals are stored as derived artifacts (subject to retention policy) and attached to the analysis result.
4. Downstream scoring uses signals to produce the final decision and evidence summary.

### Acceptance Criteria
- [ ] Signal extraction produces a stable schema (signal names and semantics versioned).
- [ ] Each signal provides: `name`, `score`, `strength`, and `notes` suitable for evidence reporting.
- [ ] Signal extraction completes within the latency budget (or supports progressive/async completion).
- [ ] The system can disable individual detectors via configuration/feature flags.
- [ ] Signal extraction is robust to common transformations (resave, resize) and degrades gracefully (lower confidence rather than incorrect certainty).

---

## Technical Implementation

### Architecture Overview
Signal extraction is a worker-stage in the analysis pipeline. It operates on a normalized image and emits a manifest of features and optional artifacts (maps, thumbnails) for evidence reporting and model inputs.

### Components Affected
- **Normalization Module:** ensures consistent input to detectors (color space, resizing rules).
- **Signal Extractor:** orchestrates detectors, handles timeouts, and collects outputs.
- **Artifact Store:** stores derived artifacts (maps, thumbnails) with tenant-scoped retention.
- **Schema Registry (logical):** versions signal names and output formats.

### Data Model Changes
```text
forensic_signals
  - analysis_id: string
  - version: string (signal schema version)
  - signals_json: json (scores + notes)
  - artifacts_json: json (optional refs to stored maps/thumbnails)
  - created_at: timestamp
```

### API Changes
No public endpoints required beyond surfacing signal summaries in `GET /v1/analyses/{id}`.

### Dependencies
- Image processing library stack (decode/encode, transforms).
- Optional GPU/accelerators if certain detectors are model-based.

---

## Integration Points

### Existing Features
- **Image Intake and Analysis API:** provides normalized inputs and stores signal outputs in results payload.
- **Forensics Rule Engine and Rule Library:** primary consumer of signals to evaluate deterministic rules efficiently.
- **AI-Generated and Edited Image Detection:** optional consumer of signals as model inputs and/or corroboration (Phase 2).
- **Evidence Reporting and Explainability:** consumes signal notes and artifacts for analyst views.
- **Monitoring, Drift, and Alerting:** uses distributions of key signals to detect drift/attack changes.

### Affected Workflows
- Analysis pipeline latency and reliability.
- Evidence report rendering (maps/thumbnails availability).

### Backward Compatibility
- Signal schema is versioned. Result payload includes `signal_schema_version`.
- Adding new signals is additive; removing/renaming requires a new schema version and migration plan.

---

## Edge Cases & Error Scenarios

### Edge Cases
1. **PNG inputs without JPEG structure**
   - **Scenario:** Some compression-based detectors are JPEG-specific.
   - **Expected Behavior:** Detectors that require JPEG either compute alternative features or mark as "not applicable."
   - **Handling:** Return signal entries with `notes` indicating N/A rather than omitting silently.

2. **Heavily compressed / low-res inputs**
   - **Scenario:** Strong compression destroys fine forensic signal.
   - **Expected Behavior:** Lower confidence; avoid false certainty.
   - **Handling:** Include an explicit "low_quality_input" signal to inform decisioning.

### Error Scenarios
1. **Detector timeout**
   - **Trigger:** A detector exceeds its time budget.
   - **User Impact:** Incomplete signals may reduce confidence.
   - **Error Message:** Not user-facing; reflected in `evidence_summary` as "some checks unavailable."
   - **Recovery:** Disable/optimize detector; fallback to other signals.

2. **Image decode failure**
   - **Trigger:** Corrupted or truncated image.
   - **User Impact:** Analysis fails or returns insufficient evidence.
   - **Error Message:** "Invalid or corrupted image file."
   - **Recovery:** Re-upload.

### Validation Rules
- Define per-detector time budgets.
- Enforce max processing resolution (e.g., downscale to a capped longest side).

### Boundary Conditions
- Artifact storage disabled: signals must still be computed; artifacts are omitted.
- No-metadata mode: metadata-derived signals are skipped with explicit notes.

---

## Test Cases

### Unit Tests
- [ ] Deterministic outputs for fixed images and fixed versions.
- [ ] Signal schema validation (required fields present).
- [ ] Detector configuration toggles (enable/disable).

### Integration Tests
- [ ] Run signal extraction for a representative set: clean photos, edited expiry date, inpainted regions, screenshot-laundered images.
- [ ] Verify that signal outputs appear in analysis results and can be used by evidence reporting.

### E2E Tests
- [ ] Submit image -> confirm signals and notes are present -> confirm evidence summary references the top signals.

### Performance Tests
- [ ] Signal extraction stage meets time budget under expected load.

### Security Tests
- [ ] Ensure no cross-tenant artifact access.
- [ ] Verify derived artifacts do not leak raw images when storage is disabled (no thumbnails stored).

---

## UI/UX Considerations

### User Interface Changes
Signals should be presented as a small set of top drivers with plain-language notes. Full raw signal dumps are available only for advanced views/debug.

### User Experience Flow
Analyst sees a short explanation of why an image was flagged, supported by one or more signal artifacts (e.g., suspicious region highlight).

### Accessibility Requirements
Evidence visuals must have text alternatives (e.g., "region around expiry date shows inconsistent compression artifacts").

### Mobile/Responsive Considerations
Evidence artifacts should render on smaller screens (zoom and pan).

---

## Security & Privacy

### Authentication Requirements
Handled by API feature.

### Authorization Rules
Signals and artifacts are tenant-scoped and only accessible to authorized roles.

### Data Privacy
Derived artifacts are treated as sensitive and governed by the same retention controls as raw images.

### Audit Logging
Log access to derived artifacts when viewed in any console.

---

## Performance Considerations

### Expected Load
Same as analysis volume; per-image multi-detector compute.

### Performance Requirements
- Detector stage supports timeouts and partial completion.

### Optimization Strategies
- Cache intermediate representations (grayscale, noise residuals).
- Run detectors in a bounded parallelism model to fit CPU/GPU budgets.

---

## Monitoring & Observability

### Metrics to Track
- Per-detector latency and timeout rates.
- Distribution drift of key signals (e.g., recompression likelihood).

### Alerts
- Detector timeout rate > 5% over 15 minutes.
- Sudden distribution shift in laundering signal (possible new attacker pattern).

### Logging
Log detector failures with `analysis_id`, detector name, and error category.

---

## Rollout Plan

### Phases
1. **Phase 1:** Minimal robust detectors + schema v1.
2. **Phase 2:** Add advanced detectors (copy-move, resampling, recapture) behind flags.

### Feature Flags
- Per-detector enable/disable.
- Artifact storage enable/disable.

### Rollback Strategy
- Disable detectors causing regressions; revert schema version pointer if needed.

---

## Open Questions

- [ ] Which detectors are essential for MVP vs. can ship later behind flags?
- [ ] What is the default cap on processing resolution for best accuracy vs. latency?

---

## References

- PRD: `PRD.md`
- Related: `features/analysis-api.md`
