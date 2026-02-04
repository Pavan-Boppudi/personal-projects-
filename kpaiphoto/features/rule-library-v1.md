# Rule Library v1 (Strict Schema + Reliability Classes)

This file is the **source of truth** for:
- which rules exist,
- what they mean,
- what they are allowed to conclude,
- and how they can be used in decisioning without ambiguity.

If a rule is not defined here, it **must not** appear in `reason_codes`.

Related policies:
- Evidence grades A/B/C/D/E: `features/signal-reliability-and-evidence-grading.md`
- Reason code wording: `features/reason-code-taxonomy-and-explanation-library.md`

---

## 0) Non-Negotiables (No Ambiguity)

1. **Facts vs inferences**
   - `FACT[A]` and `FACT[B]` rules are allowed to state **facts**.
   - Everything else (`IND[*]`) is an **inference signal** and must be expressed probabilistically.

2. **No single-signal convictions**
   - `IND[C]` and `IND[D]` cannot, by themselves, produce a "punitive" action.
   - "Tampered" labels require corroboration rules defined by decision policy.

3. **Gates are strict**
   - Any `GATE[E]` rule that triggers can force `insufficient_evidence` or reduce confidence.
   - If gates trigger, the system must not output precise localization masks as if it were certain.

4. **Every rule has explicit defaults**
   - This doc includes default thresholds for v1. Customers may override per workflow, but defaults are defined (no TBD).

---

## 1) Reliability Classes (Rule-Level)

Use these exact reliability classes:

- `FACT[A]`:
  - Cryptographic integrity/provenance verification outcomes.
  - Contributes to evidence grade A only.

- `FACT[B]`:
  - Deterministic system facts (file properties, decode success/failure, exact hash replay match, presence of a manifest).
  - Contributes to evidence grade B only.

- `GATE[E]`:
  - Quality/validity gates that force `insufficient_evidence` or impose confidence caps.
  - Contributes to evidence grade E.

- `IND[C]`:
  - Strong indicator that can contribute toward evidence grade C **with corroboration**.

- `IND[D]`:
  - Weak indicator; contributes toward evidence grade D only and must never be the sole driver.

---

## 2) Rule Schema (Strict)

Every rule entry below MUST include:

```yaml
id: RULE_ID
title: Human readable name
class: FACT[A]|FACT[B]|GATE[E]|IND[C]|IND[D]
category: quality|laundering|metadata|compression|noise_texture|copy_move|edges_blending|color_illumination|resampling_geometry|ocr_fields|domain_specific|replay|provenance|ml
max_evidence_grade: A|B|C|D|E
facts_or_inferences: fact|inference
preconditions:
  - condition: ...
defaults:
  threshold: ...
  severity: info|warn|strong
outputs:
  triggered: boolean
  strength: 0..1
  where_required: true|false
  localization:
    type: none|roi_box|boxes|heatmap|mask
    coordinate_space: original_image_pixels
policy:
  can_auto_block: false|true
  cannot_be_sole_reason_for:
    - likely_tampered
    - likely_ai_edited
explanations:
  what_we_saw: ...
  why_it_matters: ...
probable_alternatives:
  - ...
recommended_next_steps:
  - ...
```

Notes:
- `defaults.threshold` can be a number or an object. It must be defined.
- `where_required=true` means the rule must return a region if it triggers.

---

## 3) Archetypes (Reduce Repetition, Still Unambiguous)

Archetypes define shared required structure. Each rule below either:
- defines all fields explicitly, or
- uses `inherits: ARCHETYPE_ID` and overrides only the allowed override keys.

Allowed override keys:
- `title`
- `category`
- `preconditions`
- `defaults`
- `outputs.localization.type`
- `policy`
- `explanations`
- `probable_alternatives`
- `recommended_next_steps`

### ARCH_FACT_FILE_PROPERTY
```yaml
id: ARCH_FACT_FILE_PROPERTY
class: FACT[B]
max_evidence_grade: B
facts_or_inferences: fact
category: metadata
preconditions: []
defaults:
  threshold: { always: true }
  severity: info
outputs:
  triggered: true
  strength: 1.0
  where_required: false
  localization: { type: none, coordinate_space: original_image_pixels }
policy:
  can_auto_block: false
  cannot_be_sole_reason_for: [likely_tampered, likely_ai_edited]
explanations:
  what_we_saw: "Deterministic file/pipeline property observed."
  why_it_matters: "Useful for audit and downstream routing; not a fraud claim."
probable_alternatives: []
recommended_next_steps: []
```

### ARCH_GATE_QUALITY
```yaml
id: ARCH_GATE_QUALITY
class: GATE[E]
max_evidence_grade: E
facts_or_inferences: fact
category: quality
defaults:
  threshold: { value: 0 }
  severity: warn
outputs:
  triggered: false
  strength: 1.0
  where_required: false
  localization: { type: none, coordinate_space: original_image_pixels }
policy:
  can_auto_block: false
  cannot_be_sole_reason_for: [likely_tampered, likely_ai_edited]
explanations:
  what_we_saw: "Input quality is insufficient for reliable forensics."
  why_it_matters: "Low quality increases false positives/negatives; we fail safe."
probable_alternatives: []
recommended_next_steps:
  - "Request a new photo with the relevant region in focus and well-lit."
```

### ARCH_IND_LOCAL_ROI_STRONG
```yaml
id: ARCH_IND_LOCAL_ROI_STRONG
class: IND[C]
max_evidence_grade: C
facts_or_inferences: inference
category: compression
preconditions:
  - condition: "roi_available == true"
defaults:
  threshold: { trigger_strength_gte: 0.75 }
  severity: strong
outputs:
  triggered: false
  strength: 0.0
  where_required: true
  localization: { type: boxes, coordinate_space: original_image_pixels }
policy:
  can_auto_block: false
  cannot_be_sole_reason_for: [likely_tampered, likely_ai_edited]
explanations:
  what_we_saw: "A localized anomaly was detected inside the highlighted region."
  why_it_matters: "Local anomalies are consistent with edits confined to a small area (e.g., digits)."
probable_alternatives:
  - "glare/reflection can distort local texture/edges"
  - "heavy compression can create localized artifacts"
recommended_next_steps:
  - "Request the original photo (not a forwarded copy) or a retake."
```

### ARCH_IND_GLOBAL_WEAK
```yaml
id: ARCH_IND_GLOBAL_WEAK
class: IND[D]
max_evidence_grade: D
facts_or_inferences: inference
category: laundering
defaults:
  threshold: { trigger_strength_gte: 0.60 }
  severity: warn
outputs:
  triggered: false
  strength: 0.0
  where_required: false
  localization: { type: none, coordinate_space: original_image_pixels }
policy:
  can_auto_block: false
  cannot_be_sole_reason_for: [likely_tampered, likely_ai_edited]
explanations:
  what_we_saw: "A global pattern suggests the image may have been transformed."
  why_it_matters: "Transformations can reduce forensic certainty and are used to launder edits."
probable_alternatives:
  - "benign platform compression/resizing"
recommended_next_steps:
  - "Prefer the original photo upload when possible."
```

### ARCH_FACT_PROVENANCE_VERIFIED
```yaml
id: ARCH_FACT_PROVENANCE_VERIFIED
class: FACT[A]
max_evidence_grade: A
facts_or_inferences: fact
category: provenance
defaults:
  threshold: { verified: true }
  severity: info
outputs:
  triggered: false
  strength: 1.0
  where_required: false
  localization: { type: none, coordinate_space: original_image_pixels }
policy:
  can_auto_block: true
  cannot_be_sole_reason_for: []
explanations:
  what_we_saw: "Cryptographic provenance verified with valid binding."
  why_it_matters: "This is a hard integrity fact about the file with respect to the provenance system."
probable_alternatives: []
recommended_next_steps: []
```

### ARCH_FACT_REPLAY_EXACT_HASH
```yaml
id: ARCH_FACT_REPLAY_EXACT_HASH
class: FACT[B]
max_evidence_grade: B
facts_or_inferences: fact
category: replay
defaults:
  threshold: { bytes_equal: true }
  severity: warn
outputs:
  triggered: false
  strength: 1.0
  where_required: false
  localization: { type: none, coordinate_space: original_image_pixels }
policy:
  can_auto_block: false
  cannot_be_sole_reason_for: [likely_tampered, likely_ai_edited]
explanations:
  what_we_saw: "This file exactly matches a previously seen submission (byte-identical)."
  why_it_matters: "Exact reuse is a strong operational signal for replay, but not proof of fraud by itself."
probable_alternatives:
  - "legitimate re-submission of the same proof"
recommended_next_steps:
  - "Review prior linked cases and policy context before action."
```

---

## 4) Rule Definitions (v1)

### A) Quality Gates (Fail Safe)

```yaml
id: INPUT_CORRUPT_OR_UNREADABLE
inherits: ARCH_FACT_FILE_PROPERTY
title: Input corrupt or unreadable
category: quality
defaults: { threshold: { decode_success: false }, severity: warn }
policy:
  can_auto_block: false
  cannot_be_sole_reason_for: [likely_tampered, likely_ai_edited]
explanations:
  what_we_saw: "The image could not be decoded (corrupted or unsupported encoding)."
  why_it_matters: "We cannot analyze pixels reliably if the file cannot be decoded."
recommended_next_steps:
  - "Request re-upload or a new photo."
```

```yaml
id: INPUT_TOO_SMALL
inherits: ARCH_GATE_QUALITY
title: Image too small for reliable analysis
defaults: { threshold: { min_short_side_px: 256 }, severity: warn }
```

```yaml
id: INPUT_TOO_LARGE_PIXEL_COUNT
inherits: ARCH_GATE_QUALITY
title: Image too large (resource cap)
defaults: { threshold: { max_pixel_count: 20000000 }, severity: warn }
recommended_next_steps:
  - "Downscale and re-upload; prefer a clear crop of the relevant region."
```

```yaml
id: INPUT_HEAVY_BLUR
inherits: ARCH_GATE_QUALITY
title: Heavy blur detected
defaults:
  threshold:
    laplacian_var_lte: 50
  severity: warn
```

```yaml
id: INPUT_OVEREXPOSED_ROI
inherits: ARCH_GATE_QUALITY
title: Overexposed region of interest
defaults: { threshold: { roi_highlight_saturation_pct_gte: 0.30 }, severity: warn }
```

```yaml
id: INPUT_UNDEREXPOSED_ROI
inherits: ARCH_GATE_QUALITY
title: Underexposed region of interest
defaults: { threshold: { roi_shadow_clipping_pct_gte: 0.30 }, severity: warn }
```

```yaml
id: INPUT_HEAVY_COMPRESSION_GLOBAL
inherits: ARCH_GATE_QUALITY
title: Heavy compression detected (global)
defaults: { threshold: { jpeg_quality_estimate_lte: 35 }, severity: warn }
recommended_next_steps:
  - "Request the original image (not forwarded via messaging apps)."
```

```yaml
id: INPUT_STRONG_MOTION_BLUR
inherits: ARCH_GATE_QUALITY
title: Strong motion blur detected
defaults: { threshold: { motion_blur_score_gte: 0.70 }, severity: warn }
```

```yaml
id: INPUT_STRONG_GAUSSIAN_BLUR
inherits: ARCH_GATE_QUALITY
title: Strong Gaussian blur detected
defaults: { threshold: { gaussian_blur_sigma_gte: 1.6 }, severity: warn }
```

```yaml
id: INPUT_LOW_DYNAMIC_RANGE
inherits: ARCH_GATE_QUALITY
title: Low dynamic range (flat image)
defaults: { threshold: { dynamic_range_lte: 0.15 }, severity: warn }
```

### B) Laundering / Source Pipeline Indicators

```yaml
id: LAUNDERING_SCREENSHOT_LIKELY
inherits: ARCH_IND_GLOBAL_WEAK
title: Screenshot laundering likely
defaults: { threshold: { screenshot_score_gte: 0.70 }, severity: warn }
probable_alternatives:
  - "legitimate screenshot submission"
recommended_next_steps:
  - "Request an original camera photo (not a screenshot) showing the field clearly."
```

```yaml
id: LAUNDERING_RECAPTURE_LIKELY
inherits: ARCH_IND_GLOBAL_WEAK
title: Recapture (photo-of-screen/print) likely
defaults: { threshold: { recapture_score_gte: 0.70 }, severity: warn }
probable_alternatives:
  - "benign photo of a screen for convenience"
```

```yaml
id: LAUNDERING_MULTI_REENCODE_LIKELY
inherits: ARCH_IND_GLOBAL_WEAK
title: Multiple re-encodes likely
defaults: { threshold: { multi_encode_score_gte: 0.70 }, severity: warn }
```

```yaml
id: LAUNDERING_DOWNUP_SCALE_LIKELY
inherits: ARCH_IND_GLOBAL_WEAK
title: Downscale-upscale laundering likely
defaults: { threshold: { downup_scale_score_gte: 0.70 }, severity: warn }
```

```yaml
id: LAUNDERING_STRONG_SHARPEN_FILTER_LIKELY
inherits: ARCH_IND_GLOBAL_WEAK
title: Strong sharpening filter likely
defaults: { threshold: { sharpen_artifact_score_gte: 0.70 }, severity: warn }
```

```yaml
id: LAUNDERING_STRONG_DENOISE_FILTER_LIKELY
inherits: ARCH_IND_GLOBAL_WEAK
title: Strong denoise filter likely
defaults: { threshold: { denoise_artifact_score_gte: 0.70 }, severity: warn }
```

```yaml
id: LAUNDERING_COLLAGE_LAYOUT_DETECTED
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: Collage layout detected
category: laundering
defaults: { threshold: { collage_score_gte: 0.75 }, severity: strong }
outputs:
  triggered: false
  strength: 0.0
  where_required: true
  localization: { type: boxes, coordinate_space: original_image_pixels }
explanations:
  what_we_saw: "The image appears to contain multiple sub-images or seams consistent with a collage."
  why_it_matters: "Collages are frequently used to combine unrelated evidence or hide transformations."
```

```yaml
id: LAUNDERING_UI_OVERLAY_PRESENT
inherits: ARCH_IND_GLOBAL_WEAK
title: UI overlay present (screenshot-like)
defaults: { threshold: { ui_overlay_score_gte: 0.70 }, severity: warn }
```

### C) Metadata (Informational Facts Only)

```yaml
id: META_EXIF_MISSING
inherits: ARCH_FACT_FILE_PROPERTY
title: EXIF metadata missing
category: metadata
defaults: { threshold: { exif_present: false }, severity: info }
explanations:
  what_we_saw: "EXIF metadata is missing."
  why_it_matters: "Many platforms strip EXIF; absence is not suspicious by itself."
```

```yaml
id: META_EDIT_SOFTWARE_TAG
inherits: ARCH_FACT_FILE_PROPERTY
title: Editing software tag present
category: metadata
defaults: { threshold: { edit_software_tag_present: true }, severity: info }
explanations:
  what_we_saw: "Metadata indicates the file may have been processed by editing software."
  why_it_matters: "This is not proof of fraud; many benign pipelines add such tags."
```

```yaml
id: META_TIMESTAMP_INCONSISTENT
inherits: ARCH_FACT_FILE_PROPERTY
title: Timestamp inconsistency in metadata
category: metadata
defaults: { threshold: { timestamp_inconsistency: true }, severity: info }
```

```yaml
id: META_THUMBNAIL_MISMATCH
inherits: ARCH_FACT_FILE_PROPERTY
title: Embedded thumbnail mismatch
category: metadata
defaults: { threshold: { embedded_thumbnail_mismatch: true }, severity: info }
```

### D) JPEG Compression / Block Forensics

```yaml
id: JPEG_DOUBLE_COMPRESSION_GLOBAL
inherits: ARCH_IND_GLOBAL_WEAK
title: Global double-compression likely
category: compression
defaults: { threshold: { double_compression_score_gte: 0.70 }, severity: warn }
```

```yaml
id: JPEG_QUANT_TABLE_ANOMALY_GLOBAL
inherits: ARCH_IND_GLOBAL_WEAK
title: JPEG quantization table anomaly (global)
category: compression
defaults: { threshold: { quant_table_anomaly_score_gte: 0.70 }, severity: warn }
```

```yaml
id: JPEG_BLOCK_GRID_MISALIGNMENT_LOCAL
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: Local JPEG block grid misalignment
category: compression
defaults: { threshold: { block_grid_misalignment_score_gte: 0.75 }, severity: strong }
```

```yaml
id: JPEG_BLOCK_BOUNDARY_ANOMALY_IN_ROI
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: JPEG block boundary anomaly in ROI
category: compression
defaults: { threshold: { block_boundary_anomaly_score_gte: 0.75 }, severity: strong }
```

```yaml
id: JPEG_RECOMP_LOCAL_INCONSISTENT
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: Local recompression inconsistency
category: compression
defaults: { threshold: { local_recomp_score_gte: 0.75 }, severity: strong }
```

```yaml
id: JPEG_GHOST_REGION_SUSPECT
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: JPEG ghost region suspected
category: compression
defaults: { threshold: { jpeg_ghost_score_gte: 0.75 }, severity: strong }
```

```yaml
id: JPEG_DCT_STATS_OUTLIER_ROI
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: DCT statistics outlier in ROI
category: compression
defaults: { threshold: { dct_outlier_score_gte: 0.75 }, severity: strong }
```

```yaml
id: JPEG_CHROMA_SUBSAMPLE_MISMATCH_LOCAL
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: Local chroma subsampling mismatch
category: compression
defaults: { threshold: { chroma_mismatch_score_gte: 0.75 }, severity: strong }
```

### E) Noise / Texture Consistency

```yaml
id: NOISE_RESIDUAL_MISMATCH_ROI
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: Noise residual mismatch in ROI
category: noise_texture
defaults: { threshold: { noise_mismatch_score_gte: 0.75 }, severity: strong }
```

```yaml
id: NOISE_TOO_SMOOTH_ROI
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: ROI too smooth vs surroundings
category: noise_texture
defaults: { threshold: { smoothness_outlier_score_gte: 0.75 }, severity: strong }
```

```yaml
id: NOISE_TOO_HIGH_ROI
inherits: ARCH_IND_GLOBAL_WEAK
title: ROI noise unusually high
category: noise_texture
defaults: { threshold: { roi_noise_outlier_score_gte: 0.70 }, severity: warn }
outputs:
  triggered: false
  strength: 0.0
  where_required: true
  localization: { type: roi_box, coordinate_space: original_image_pixels }
```

```yaml
id: NOISE_DIRECTIONAL_PATTERN_SUSPECT
inherits: ARCH_IND_GLOBAL_WEAK
title: Directional noise pattern suspicious
category: noise_texture
defaults: { threshold: { directional_noise_score_gte: 0.70 }, severity: warn }
```

```yaml
id: TEXTURE_STATS_OUTLIER_ROI
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: Texture statistics outlier in ROI
category: noise_texture
defaults: { threshold: { texture_outlier_score_gte: 0.75 }, severity: strong }
```

```yaml
id: DENOISE_ARTIFACT_SUSPECT
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: Denoise artifact suspected
category: noise_texture
defaults: { threshold: { denoise_artifact_score_gte: 0.75 }, severity: strong }
```

### F) Copy-Move / Clone Forgeries

```yaml
id: COPY_MOVE_DETECTED_SMALL
inherits: ARCH_IND_GLOBAL_WEAK
title: Copy-move detected (small)
category: copy_move
defaults: { threshold: { copy_move_score_gte: 0.70, min_area_ratio: 0.005 }, severity: warn }
outputs:
  triggered: false
  strength: 0.0
  where_required: true
  localization: { type: boxes, coordinate_space: original_image_pixels }
```

```yaml
id: COPY_MOVE_DETECTED_MEDIUM
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: Copy-move detected (medium)
category: copy_move
defaults: { threshold: { copy_move_score_gte: 0.75, min_area_ratio: 0.01 }, severity: strong }
```

```yaml
id: COPY_MOVE_DETECTED_LARGE_IN_ROI
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: Copy-move detected (large, ROI)
category: copy_move
defaults: { threshold: { copy_move_score_gte: 0.80, min_area_ratio: 0.02 }, severity: strong }
```

```yaml
id: CLONE_MATCHES_MULTIPLE_REGIONS
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: Clone matches multiple regions
category: copy_move
defaults: { threshold: { clone_multi_match_score_gte: 0.75 }, severity: strong }
```

```yaml
id: REPEATED_PATCHES_IN_TEXT_ROI
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: Repeated patches in text ROI
category: copy_move
defaults: { threshold: { repeated_patch_score_gte: 0.75 }, severity: strong }
```

### G) Edges / Blending / Seam Artifacts

```yaml
id: EDGE_SHARPNESS_MISMATCH_ROI
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: Edge sharpness mismatch in ROI
category: edges_blending
defaults: { threshold: { edge_mismatch_score_gte: 0.75 }, severity: strong }
```

```yaml
id: EDGE_HALO_AROUND_TEXT
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: Halo around text edges
category: edges_blending
defaults: { threshold: { halo_score_gte: 0.75 }, severity: strong }
```

```yaml
id: EDGE_COLOR_FRINGE_AROUND_TEXT
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: Color fringe around text edges
category: edges_blending
defaults: { threshold: { fringe_score_gte: 0.75 }, severity: strong }
```

```yaml
id: SEAM_DETECTED_IN_LABEL_REGION
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: Seam detected in label region
category: edges_blending
defaults: { threshold: { seam_score_gte: 0.75 }, severity: strong }
```

```yaml
id: ANTI_ALIASING_INCONSISTENT_TEXT
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: Anti-aliasing inconsistent in text
category: edges_blending
defaults: { threshold: { aa_inconsistency_score_gte: 0.75 }, severity: strong }
```

```yaml
id: LOCAL_BLUR_APPLIED_TO_HIDE_SEAM
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: Local blur likely used to hide seam
category: edges_blending
defaults: { threshold: { local_blur_hide_score_gte: 0.75 }, severity: strong }
```

### H) Color / Illumination Consistency

```yaml
id: HSV_SATURATION_SPIKE_ROI
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: Saturation spike in ROI
category: color_illumination
defaults: { threshold: { sat_spike_score_gte: 0.75 }, severity: strong }
```

```yaml
id: HSV_HUE_SHIFT_ROI
inherits: ARCH_IND_GLOBAL_WEAK
title: Hue shift in ROI
category: color_illumination
defaults: { threshold: { hue_shift_score_gte: 0.70 }, severity: warn }
outputs:
  triggered: false
  strength: 0.0
  where_required: true
  localization: { type: roi_box, coordinate_space: original_image_pixels }
```

```yaml
id: LAB_AB_CHANNEL_OUTLIER_ROI
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: Lab a/b channel outlier in ROI
category: color_illumination
defaults: { threshold: { lab_outlier_score_gte: 0.75 }, severity: strong }
```

```yaml
id: WHITE_BALANCE_LOCAL_SHIFT
inherits: ARCH_IND_GLOBAL_WEAK
title: Local white balance shift
category: color_illumination
defaults: { threshold: { wb_shift_score_gte: 0.70 }, severity: warn }
outputs:
  triggered: false
  strength: 0.0
  where_required: true
  localization: { type: roi_box, coordinate_space: original_image_pixels }
```

```yaml
id: SHADING_MODEL_INCONSISTENT_ROI
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: Shading inconsistency in ROI
category: color_illumination
defaults: { threshold: { shading_inconsistency_score_gte: 0.75 }, severity: strong }
```

```yaml
id: SPECULAR_HIGHLIGHT_INCONSISTENT_ROI
inherits: ARCH_IND_GLOBAL_WEAK
title: Specular highlight inconsistency
category: color_illumination
defaults: { threshold: { specular_inconsistency_score_gte: 0.70 }, severity: warn }
outputs:
  triggered: false
  strength: 0.0
  where_required: true
  localization: { type: roi_box, coordinate_space: original_image_pixels }
```

### I) Resampling / Geometry

```yaml
id: LOCAL_RESAMPLING_DETECTED_ROI
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: Local resampling detected in ROI
category: resampling_geometry
defaults: { threshold: { local_resampling_score_gte: 0.75 }, severity: strong }
```

```yaml
id: GLOBAL_RESAMPLING_ONLY
inherits: ARCH_IND_GLOBAL_WEAK
title: Global resampling only (caveat)
category: resampling_geometry
defaults: { threshold: { global_resampling_score_gte: 0.70 }, severity: info }
explanations:
  what_we_saw: "Global resampling detected across the image."
  why_it_matters: "Global resizing is common and not proof of localized tampering; it primarily reduces certainty."
```

```yaml
id: LOCAL_WARP_DETECTED_ROI
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: Local warp detected in ROI
category: resampling_geometry
defaults: { threshold: { local_warp_score_gte: 0.75 }, severity: strong }
```

```yaml
id: TEXT_BASELINE_WARP_INCONSISTENT
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: Text baseline warp inconsistent
category: resampling_geometry
defaults: { threshold: { baseline_warp_score_gte: 0.75 }, severity: strong }
```

```yaml
id: PERSPECTIVE_INCONSISTENT_WITH_LABEL
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: Perspective inconsistent with label plane
category: resampling_geometry
defaults: { threshold: { perspective_mismatch_score_gte: 0.75 }, severity: strong }
```

### J) OCR / Field-Level Signals (Never Standalone Proof)

```yaml
id: FIELD_ROI_NOT_FOUND
inherits: ARCH_IND_GLOBAL_WEAK
title: Field ROI not found
category: ocr_fields
defaults: { threshold: { roi_found: false }, severity: warn }
explanations:
  what_we_saw: "We could not find the expected field region (e.g., expiry date area)."
  why_it_matters: "Without the field region, we cannot localize edits or validate fields reliably."
recommended_next_steps:
  - "Request a new photo showing the field clearly."
```

```yaml
id: FIELD_ROI_LOW_CONFIDENCE
inherits: ARCH_IND_GLOBAL_WEAK
title: Field ROI low confidence
category: ocr_fields
defaults: { threshold: { roi_confidence_lte: 0.40 }, severity: warn }
```

```yaml
id: OCR_CONFIDENCE_LOW
inherits: ARCH_IND_GLOBAL_WEAK
title: OCR confidence low
category: ocr_fields
defaults: { threshold: { ocr_confidence_lte: 0.50 }, severity: warn }
```

```yaml
id: EXPIRY_DATE_FORMAT_INVALID
inherits: ARCH_IND_GLOBAL_WEAK
title: Expiry date format invalid
category: ocr_fields
defaults: { threshold: { format_valid: false }, severity: warn }
policy:
  can_auto_block: false
  cannot_be_sole_reason_for: [likely_tampered, likely_ai_edited]
explanations:
  what_we_saw: "The extracted expiry date text does not match expected formats."
  why_it_matters: "This can indicate OCR errors or manipulation; it must be corroborated with pixel evidence."
```

```yaml
id: EXPIRY_DATE_RANGE_IMPOSSIBLE
inherits: ARCH_IND_GLOBAL_WEAK
title: Expiry date range impossible
category: ocr_fields
defaults: { threshold: { range_plausible: false }, severity: warn }
```

```yaml
id: AMOUNT_FORMAT_INVALID
inherits: ARCH_IND_GLOBAL_WEAK
title: Amount format invalid
category: ocr_fields
defaults: { threshold: { amount_format_valid: false }, severity: warn }
```

```yaml
id: AMOUNT_RANGE_SUSPICIOUS
inherits: ARCH_IND_GLOBAL_WEAK
title: Amount range suspicious (configurable)
category: ocr_fields
defaults: { threshold: { amount_range_suspicious: true }, severity: warn }
```

```yaml
id: FIELD_DUPLICATE_MISMATCH
inherits: ARCH_IND_GLOBAL_WEAK
title: Duplicate field mismatch
category: ocr_fields
defaults: { threshold: { duplicate_fields_match: false }, severity: warn }
```

```yaml
id: FONT_STYLE_INCONSISTENT_IN_FIELD_ROI
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: Font style inconsistent inside field ROI
category: ocr_fields
defaults: { threshold: { font_inconsistency_score_gte: 0.75 }, severity: strong }
```

### K) Domain-Specific (Quick Commerce / Food)

```yaml
id: QC_EXPIRY_ROI_OCCLUDED
inherits: ARCH_IND_GLOBAL_WEAK
title: Expiry ROI occluded
category: domain_specific
defaults: { threshold: { roi_occlusion_pct_gte: 0.40 }, severity: warn }
recommended_next_steps:
  - "Request a retake with expiry date visible, in focus, and without glare."
```

```yaml
id: QC_LABEL_REGION_OCCLUDED
inherits: ARCH_IND_GLOBAL_WEAK
title: Label region occluded
category: domain_specific
defaults: { threshold: { label_occlusion_pct_gte: 0.40 }, severity: warn }
```

```yaml
id: QC_SUSPECT_DIGIT_REPLACEMENT
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: Suspected digit replacement in expiry/label field
category: domain_specific
defaults: { threshold: { digit_replace_score_gte: 0.80 }, severity: strong }
```

```yaml
id: QC_STICKER_OVERLAY_SUSPECT
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: Sticker overlay suspected (covering original print)
category: domain_specific
defaults: { threshold: { sticker_overlay_score_gte: 0.80 }, severity: strong }
```

```yaml
id: QC_DEFECT_INSERTION_SUSPECT
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: Defect insertion suspected (worms/rot/mold)
category: domain_specific
defaults: { threshold: { defect_insertion_score_gte: 0.80 }, severity: strong }
```

```yaml
id: QC_MOLD_TEXTURE_ANOMALY
inherits: ARCH_IND_GLOBAL_WEAK
title: Mold-like texture anomaly (low severity)
category: domain_specific
defaults: { threshold: { mold_texture_score_gte: 0.70 }, severity: warn }
```

```yaml
id: QC_WORM_LIKE_STRUCTURE_ANOMALY
inherits: ARCH_IND_GLOBAL_WEAK
title: Worm-like structure anomaly (low severity)
category: domain_specific
defaults: { threshold: { worm_structure_score_gte: 0.70 }, severity: warn }
```

### L) Domain-Specific (Documents)

```yaml
id: DOC_FIELD_ROI_OCCLUDED
inherits: ARCH_IND_GLOBAL_WEAK
title: Document field ROI occluded
category: domain_specific
defaults: { threshold: { doc_field_occlusion_pct_gte: 0.40 }, severity: warn }
```

```yaml
id: DOC_TEMPLATE_SPLICING_SUSPECT
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: Document template splicing suspected
category: domain_specific
defaults: { threshold: { doc_splice_score_gte: 0.80 }, severity: strong }
```

```yaml
id: DOC_FONT_INCONSISTENT_IN_FIELD
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: Document font inconsistent in field
category: domain_specific
defaults: { threshold: { doc_font_inconsistency_score_gte: 0.80 }, severity: strong }
```

```yaml
id: DOC_ALIGNMENT_GRID_MISMATCH
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: Document alignment grid mismatch
category: domain_specific
defaults: { threshold: { doc_alignment_mismatch_score_gte: 0.80 }, severity: strong }
```

```yaml
id: DOC_STAMP_OR_SEAL_INCONSISTENT
inherits: ARCH_IND_GLOBAL_WEAK
title: Stamp/seal inconsistent (must corroborate)
category: domain_specific
defaults: { threshold: { stamp_inconsistency_score_gte: 0.70 }, severity: warn }
```

### M) Replay / Reuse

```yaml
id: REPLAY_EXACT_MATCH_FOUND
inherits: ARCH_FACT_REPLAY_EXACT_HASH
title: Exact replay match found
```

```yaml
id: REPLAY_NEAR_DUPLICATE_FOUND
inherits: ARCH_IND_GLOBAL_WEAK
title: Near-duplicate match found
category: replay
defaults: { threshold: { similarity_gte: 0.92 }, severity: warn }
explanations:
  what_we_saw: "A prior submission appears near-identical (within similarity threshold)."
  why_it_matters: "Near-duplicates often indicate reuse with crop/resize/recompression."
probable_alternatives:
  - "legitimate re-submission with minor transformations"
```

```yaml
id: REPLAY_PARTIAL_MATCH_FOUND
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: Partial replay match found (collage/partial reuse)
category: replay
defaults: { threshold: { partial_match_score_gte: 0.80 }, severity: strong }
```

### N) Provenance / Watermark (Positive Signals)

```yaml
id: PROVENANCE_VERIFIED
inherits: ARCH_FACT_PROVENANCE_VERIFIED
title: Provenance verified
```

```yaml
id: PROVENANCE_PRESENT_UNVERIFIED
inherits: ARCH_FACT_FILE_PROPERTY
title: Provenance present but unverified
category: provenance
defaults: { threshold: { provenance_present: true, provenance_verified: false }, severity: info }
explanations:
  what_we_saw: "Provenance information appears present but could not be verified."
  why_it_matters: "Presence is a fact; verification is required before treating it as a hard integrity signal."
```

```yaml
id: PROVENANCE_BINDING_INVALID
inherits: ARCH_FACT_FILE_PROPERTY
title: Provenance binding invalid
category: provenance
defaults: { threshold: { provenance_verified: false, binding_invalid: true }, severity: warn }
explanations:
  what_we_saw: "A provenance binding check failed (file bytes do not match expected binding)."
  why_it_matters: "This can indicate file transformation since signing; also can occur due to benign transcoding."
probable_alternatives:
  - "platform resizing/transcoding broke binding"
```

```yaml
id: WATERMARK_DETECTED_UNVERIFIED
inherits: ARCH_IND_GLOBAL_WEAK
title: Watermark detected (unverified)
category: provenance
defaults: { threshold: { watermark_score_gte: 0.70 }, severity: info }
explanations:
  what_we_saw: "A pattern consistent with a watermark was detected, but cannot be verified."
  why_it_matters: "Unverified watermark detection is informational only and must not drive punitive actions."
```

### O) ML-Assisted (Explainability Required)

```yaml
id: ML_AI_GENERATED_HIGH
inherits: ARCH_IND_GLOBAL_WEAK
title: ML indicates AI-generated (high)
category: ml
defaults: { threshold: { p_ai_generated_gte: 0.90 }, severity: strong }
policy:
  can_auto_block: false
  cannot_be_sole_reason_for: [likely_tampered, likely_ai_edited]
explanations:
  what_we_saw: "Model indicates the image is likely AI-generated."
  why_it_matters: "Fully synthetic proof is a common fraud tactic; this must be calibrated and explained."
recommended_next_steps:
  - "Route to review; request original capture if policy requires."
```

```yaml
id: ML_AI_EDITED_HIGH
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: ML indicates AI-edited region (high)
category: ml
defaults: { threshold: { p_ai_edited_gte: 0.90 }, severity: strong }
```

```yaml
id: ML_TAMPER_LOCALIZATION_HIGH_CONFIDENCE
inherits: ARCH_IND_LOCAL_ROI_STRONG
title: ML tamper localization high confidence
category: ml
defaults: { threshold: { mask_confidence_gte: 0.85 }, severity: strong }
outputs:
  triggered: false
  strength: 0.0
  where_required: true
  localization: { type: mask, coordinate_space: original_image_pixels }
```

```yaml
id: ML_CONFLICTS_WITH_FORENSICS
inherits: ARCH_IND_GLOBAL_WEAK
title: ML conflicts with forensics (caveat)
category: ml
defaults: { threshold: { conflict_score_gte: 0.70 }, severity: warn }
explanations:
  what_we_saw: "Signals disagree (ML vs classic forensics)."
  why_it_matters: "Disagreement increases uncertainty; prefer review or request more proof."
```

---

## 5) Decision Constraints (Rule Library Level)

These constraints are part of v1 and are required:

1. `FACT[A]` may directly set `evidence_grade=A` when verified, but still must not claim "truth of scene."
2. `FACT[B]` may set `evidence_grade=B` facts and affect routing, but never claim "tampered."
3. `GATE[E]` caps confidence and may force `insufficient_evidence`.
4. `IND[C]` can contribute to grade C only with corroboration:
   - at least **two independent categories** above their trigger thresholds in overlapping regions, OR
   - one `IND[C]` plus a second confirming signal (any `IND[C]` or calibrated `ML_*` rule) in the same region.
5. `IND[D]` never upgrades beyond grade D and must never cause punitive action.

