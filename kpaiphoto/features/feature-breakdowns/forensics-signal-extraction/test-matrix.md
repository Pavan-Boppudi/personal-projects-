# Test Matrix: Forensics Signal Extraction (Metadata + Pixel)

This matrix is focused on correctness, determinism, and safe degradation of the *signal extraction* stage. It complements the per-user-story test cases in `us-*.md`.

## From Spec: Edge Cases

- **TM-SPEC-E01**: PNG inputs without JPEG structure → JPEG-specific detectors are `not_applicable` (with explicit notes), not silently omitted.
- **TM-SPEC-E02**: Heavily compressed / low-res inputs → confidence degrades; quality flags (e.g., `low_quality_input`) are emitted to prevent false certainty.

## From Spec: Error Scenarios

- **TM-SPEC-R01**: Detector timeout → partial signal set produced, with explicit “some checks unavailable” semantics.
- **TM-SPEC-R02**: Image decode failure → deterministic failure outcome (`invalid_or_corrupted_image`) or `insufficient_evidence` per policy.

## A. Normalization and Preprocessing

- **TM-A01**: Color space normalization is deterministic (same bytes ⇒ same normalized representation).
- **TM-A02**: EXIF orientation is handled consistently (policy-defined) for detector coordinate spaces.
- **TM-A03**: Downscaling uses deterministic algorithm and capped longest-side; transform metadata preserved.
- **TM-A04**: Alpha channel handling (PNG) is deterministic (premultiply vs discard vs composite policy tested).
- **TM-A05**: Animated/multi-frame inputs are rejected or reduced deterministically (policy tested).

## B. Signal Schema and Versioning

- **TM-B01**: Output includes `signal_schema_version` for every run.
- **TM-B02**: Each signal entry has required fields: `name`, `score`/`strength`, and `notes`.
- **TM-B03**: Signal names are stable; additions are additive; removals/renames require version bump.
- **TM-B04**: Signal semantics do not change silently within a schema version (fixture tests).
- **TM-B05**: Output ordering is deterministic (signals sorted by name or stable id).

## C. Detector Applicability and “Not Applicable”

- **TM-C01**: JPEG-only detectors mark `not_applicable` for PNG/WebP (with note).
- **TM-C02**: No-metadata mode skips metadata detectors with explicit notes.
- **TM-C03**: Artifact-storage-disabled mode omits map artifacts but still returns signal scores/notes.
- **TM-C04**: Missing ROI (if ROI-based detectors exist) yields explicit `not_applicable` rather than empty regions.
- **TM-C05**: Preconditions failures do not crash; they are represented consistently.

## D. Core Detector Categories (Coverage)

- **TM-D01**: Metadata-derived signals: EXIF presence/consistency, software tag presence, timestamp plausibility (best effort).
- **TM-D02**: Compression/recompression signals: quantization/block artifacts/recompression likelihood for JPEG inputs.
- **TM-D03**: ELA-style delta features (or equivalent) behave deterministically and are bounded by time budget.
- **TM-D04**: Noise/texture consistency signals detect local inconsistency and produce interpretable notes.
- **TM-D05**: Copy-move signals detect repeated patches and can optionally provide match maps.
- **TM-D06**: Edge/gradient anomaly signals detect haloing/sharpness discontinuities.
- **TM-D07**: Color/illumination consistency signals detect chroma/shading/local WB inconsistencies.
- **TM-D08**: Resampling artifacts signals detect scaling/warping patterns and produce consistent outputs.
- **TM-D09**: Laundering classification signals detect screenshot/recapture heuristics and emit explicit caveats.

## E. Evidence Maps (Artifacts)

- **TM-E01**: Evidence maps include alignment metadata (scale, offsets) to map back to original pixels.
- **TM-E02**: Evidence maps are deterministic for same inputs + detector version.
- **TM-E03**: Evidence maps are bounded in size and encoded efficiently (no unbounded blobs).
- **TM-E04**: Evidence maps have consistent coordinate space identifiers.
- **TM-E05**: When a detector is `not_applicable`, its map is not emitted (no misleading empty overlays).

## F. Time Budgets and Partial Completion

- **TM-F01**: Per-detector time budgets are enforced; slow detectors timeout and report unavailability.
- **TM-F02**: Timeout does not crash the stage; overall extraction continues with remaining detectors.
- **TM-F03**: Concurrency is bounded; parallel detectors do not exceed CPU/memory budgets.
- **TM-F04**: Budget exceed events emit metrics and can trigger alerts.
- **TM-F05**: A detector that times out repeatedly can be disabled via config and reflected in outputs.

## G. Transformation Robustness (Laundering)

- **TM-G01**: Resave (JPEG re-encode) reduces confidence appropriately, does not produce stronger certainty.
- **TM-G02**: Resize/crop still yields stable signal behavior and explicit degradation when needed.
- **TM-G03**: Screenshot-laundered inputs trigger laundering signals and quality flags appropriately.
- **TM-G04**: “Photo of photo” / moire patterns are handled deterministically (no crashes, explicit notes).
- **TM-G05**: Extremely low-quality inputs produce `low_quality_input` signal and safe downstream posture.

## H. Storage / Retention and Tenant Isolation

- **TM-H01**: Derived artifacts are tenant-scoped; cross-tenant access is impossible.
- **TM-H02**: When storage is disabled, no derived artifacts are written (and this is testable).
- **TM-H03**: When retention expires, artifacts are removed but signal summaries remain per policy.
- **TM-H04**: Logging does not include raw images or unredacted metadata.

## I. Determinism Regression Harness

- **TM-I01**: Fixed fixture set yields identical signal outputs under pinned versions.
- **TM-I02**: Any change to detector semantics requires version bump and fixture update with justification.
- **TM-I03**: Floating point stability policy (rounding/serialization) prevents flaky diffs.

