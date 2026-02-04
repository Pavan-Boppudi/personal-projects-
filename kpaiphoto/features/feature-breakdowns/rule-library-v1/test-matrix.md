# Test Matrix: Rule Library v1 (Strict Schema + Reliability Classes)

This matrix targets *rule catalog correctness* and *policy safety*. It complements the per-story tests in `us-*.md`.

## A. Non-Negotiables (No Ambiguity)

- **TM-A01**: `FACT[A]` and `FACT[B]` rules produce only deterministic facts (no probabilistic language).
- **TM-A02**: `IND[*]` rules are never represented as facts in outputs (no “confirmed tamper” claims).
- **TM-A03**: `IND[C]`/`IND[D]` cannot alone produce punitive action; decisioning enforces corroboration policy.
- **TM-A04**: Any `GATE[E]` rule that triggers enforces “fail safe” behavior (e.g., `insufficient_evidence` or confidence cap).
- **TM-A05**: If a `GATE[E]` triggers, localization masks are not returned “as if certain” (policy-driven suppression).
- **TM-A06**: Every rule entry has explicit defaults (`defaults.threshold` present; no implicit defaults).

## B. Schema Validation (Strict)

- **TM-B01**: Missing required field `id` → validation fails.
- **TM-B02**: Missing required field `class` → validation fails.
- **TM-B03**: Missing required field `category` → validation fails.
- **TM-B04**: Missing `max_evidence_grade` → validation fails.
- **TM-B05**: Missing `facts_or_inferences` → validation fails.
- **TM-B06**: Missing `preconditions` → validation fails (must be present even if empty).
- **TM-B07**: Missing `defaults.threshold` → validation fails.
- **TM-B08**: Missing `outputs.localization.type` → validation fails.
- **TM-B09**: Missing `policy.cannot_be_sole_reason_for` → validation fails (must be present even if empty).
- **TM-B10**: Missing `explanations.what_we_saw` or `explanations.why_it_matters` → validation fails.
- **TM-B11**: Unknown enum values for `class` → validation fails.
- **TM-B12**: Unknown enum values for `category` → validation fails.
- **TM-B13**: Unknown enum values for `outputs.localization.type` → validation fails.
- **TM-B14**: Non-unique `id` values → validation fails.
- **TM-B15**: Threshold values outside allowed ranges → validation fails (policy-defined).

## C. Reliability Class Constraints

- **TM-C01**: `FACT[A]` rules must be `facts_or_inferences=fact` and `max_evidence_grade=A`.
- **TM-C02**: `FACT[B]` rules must be `facts_or_inferences=fact` and `max_evidence_grade=B`.
- **TM-C03**: `GATE[E]` rules must be `facts_or_inferences=fact` and `max_evidence_grade=E`.
- **TM-C04**: `IND[C]` rules must have `facts_or_inferences=inference` and `max_evidence_grade=C`.
- **TM-C05**: `IND[D]` rules must have `facts_or_inferences=inference` and `max_evidence_grade=D`.
- **TM-C06**: `policy.can_auto_block=true` is allowed only for explicitly-approved classes/categories (e.g., provenance facts) per policy.

## D. Preconditions and Where/Localization Requirements

- **TM-D01**: If `outputs.where_required=true` and rule triggers, a region must be present (or evaluation fails safe).
- **TM-D02**: If `where_required=false`, region must be omitted (or explicitly `none`), not random/empty boxes.
- **TM-D03**: Preconditions reference only whitelisted signal keys (no free-form code).
- **TM-D04**: JPEG-only rules declare format preconditions and are not evaluated on PNG/WebP.
- **TM-D05**: ROI-required rules declare `roi_available==true` precondition and fail safe otherwise.

## E. Archetypes and Inheritance

- **TM-E01**: Rule using `inherits: ARCH_*` must resolve to a complete rule after applying overrides.
- **TM-E02**: Only allowed override keys are permitted; unknown overrides fail validation.
- **TM-E03**: Inheritance does not allow overriding `class` unless explicitly allowed by policy.
- **TM-E04**: Inheritance resolution is deterministic (same bundle always yields same resolved rule).

## F. Explanation and Reason Code Stability

- **TM-F01**: Rules not defined in `rule-library-v1` must never appear in output `reason_codes`.
- **TM-F02**: Explanation text is stable and does not contain internal implementation details.
- **TM-F03**: `probable_alternatives` and `recommended_next_steps` lists are bounded and use documented enums/strings policy.
- **TM-F04**: Reason-code wording matches the taxonomy rules (see explanation library).

## G. Compatibility and Versioning

- **TM-G01**: Additive rule addition in a version follows policy (allowed vs requires bump); enforced in CI.
- **TM-G02**: Removing a rule requires a version bump; enforced in CI.
- **TM-G03**: Semantic changes to a rule require a version bump; enforced in CI.
- **TM-G04**: Default thresholds are pinned per version; changes are versioned and reproducible.

## H. Safety Integration (Downstream)

- **TM-H01**: Decisioning consumes `GATE[E]` reliably (confidence caps/insufficient-evidence behavior is consistent).
- **TM-H02**: Decisioning enforces corroboration before punitive actions for `IND[C]/IND[D]`.
- **TM-H03**: Evidence grading maps rule classes to grade ceilings (no `IND[D]` leading to grade A/B).

