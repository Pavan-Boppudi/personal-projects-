# Validation Checklist (Spec + Output Lint Rules)

This checklist defines what must be true for KaiDetect documentation/specs and outputs to be considered valid. Any violation is a **release blocker** for rule bundle/model bundle/schema changes.

Scope:
- API schema validity
- Rule library validity
- Reason-code + explanation validity
- Evidence grade + language validity
- Localization validity

Primary references:
- Evidence grades: `features/signal-reliability-and-evidence-grading.md`
- Rule source of truth: `features/rule-library-v1.md`
- Explanation rules: `features/reason-code-taxonomy-and-explanation-library.md`
- API contract: `features/analysis-api.md`

---

## A) Spec Integrity Checks (Static)

### A1. Rule Library (Hard Fail)
- [ ] Every rule entry in `features/rule-library-v1.md` has all required fields from “Rule Schema (Strict)”.
- [ ] `id` is unique across all rules and archetypes.
- [ ] `class` is one of: `FACT[A]`, `FACT[B]`, `GATE[E]`, `IND[C]`, `IND[D]`.
- [ ] `max_evidence_grade` is consistent with `class`:
  - `FACT[A]` -> `A`
  - `FACT[B]` -> `B`
  - `GATE[E]` -> `E`
  - `IND[C]` -> `C`
  - `IND[D]` -> `D`
- [ ] `defaults.threshold` is present (no missing defaults, no “TBD”).
- [ ] `outputs.localization.coordinate_space == original_image_pixels` for any rule that outputs regions/masks.
- [ ] If `outputs.where_required == true`, then `outputs.localization.type` is NOT `none`.
- [ ] `policy.cannot_be_sole_reason_for` is present for all `IND[*]` rules.

### A2. Reason Code Library (Hard Fail)
- [ ] For any reason code with `source=rule`, `code` matches an existing rule `id` in `features/rule-library-v1.md` exactly (case-sensitive).
- [ ] For any reason code with `source=rule`, `category`, `reliability_class`, and `max_evidence_grade` match the rule definition.
- [ ] `language_rules.forbidden_phrases_global` exists and contains at least:
  - "100%", "proven", "fraud", "scam", "fake", "forged"
- [ ] For any reason code with `requires_localization=true`, templates include a “where” anchor requirement (or the library explicitly supports a “location unavailable” caveat path).

### A3. API Contract (Hard Fail)
- [ ] `features/analysis-api.md` includes `facts`, `probabilities`, and `evidence_grade` in the response schema.
- [ ] `facts` contains only deterministic observations (no inferred claims).
- [ ] Localization coordinate space is explicit: `localization.coordinate_space` exists.

---

## B) Output Lint Rules (Runtime / Test-Time)

These are checks over actual API responses (golden tests + regression suite).

### B1. Required Fields (Hard Fail)
- [ ] Every completed analysis includes:
  - `decision.label`
  - `probabilities` (all keys present: clean/tampered/ai_generated/ai_edited)
  - `evidence_grade`
  - `model_version`, `rule_library_version`, `decision_version`
- [ ] Every response includes `facts.format`, `facts.width`, `facts.height`.

### B2. Probabilities Sanity (Hard Fail)
- [ ] All probabilities are in [0,1].
- [ ] Probability keys are always present (never omitted).
- [ ] Sum of probabilities is within tolerance of 1.0 (define tolerance, e.g., +/- 0.02) OR explicitly document why they are not mutually exclusive.

### B3. Evidence Grade Consistency (Hard Fail)
- [ ] If any `GATE[E]` quality gate triggers, `evidence_grade` must be `E` OR confidence must be capped (define cap, e.g., `decision.confidence <= 0.40`).
- [ ] `FACT[A]` rules may set `evidence_grade=A` only when provenance is verified and binding is valid per rule.
- [ ] `FACT[B]` rules must never, by themselves, cause `decision.label` to be `likely_tampered` or `likely_ai_edited`.

### B4. Localization Requirements (Hard Fail)
- [ ] If `decision.label` is `likely_tampered` or `likely_ai_edited`, then at least one localization artifact exists:
  - non-empty `evidence_summary.suspect_regions`, OR
  - `localization.tamper_mask_rle` present, OR
  - `localization.tamper_heatmap_ref` present.
- [ ] If `evidence_grade` is `D` or `E`, the system must NOT return a pixel-precise mask with “high confidence” semantics.
  - Allowed: boxes + caveats.
  - Allowed: low-resolution heatmap with explicit caveat.

### B5. Language Lint (Hard Fail)
For every string field in:
- `evidence_summary.*`
- `explainability.explanations[*].*`
- `explainability.reason_codes`
- `probable_alternatives`

Enforce:
- [ ] No forbidden words appear: "100%", "proven", "fraud", "scam", "fake", "forged".
- [ ] Grade-based phrasing rules:
  - If `evidence_grade == D`, no “very likely” / “high confidence”.
  - If `evidence_grade == E`, no claims of clean/tampered/AI-generated; must contain "insufficient evidence" style language.

### B6. Reason Code Validity (Hard Fail)
- [ ] Every `explainability.reason_codes[*]` exists in `features/rule-library-v1.md` OR is a documented `SYSTEM_` reason code.
- [ ] If a reason code requires localization, `explainability.explanations[*].where` exists OR an explicit “location unavailable” caveat exists.

---

## C) Release Gate Checklist (Process)

### C1. Rule Bundle Updates
- [ ] Run regression suite including laundering transforms and edge-case library.
- [ ] Confirm no increase in false localization rate on clean sets.
- [ ] Confirm no language lint failures on golden report outputs.

### C2. Model Updates
- [ ] Calibration report updated and stored with `model_version`.
- [ ] Slice metrics reported for:
  - quick commerce expiry edits
  - defect insertion
  - document field edits
  - laundering variants (screenshot/recapture/recompress)

### C3. Threshold Updates
- [ ] Policy simulator run for workflow; impact report saved.
- [ ] Rollback plan documented; canary enabled for a subset of traffic.

