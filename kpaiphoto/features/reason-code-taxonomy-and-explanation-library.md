# Reason Code Taxonomy and Explanation Library (Human-Readable "Why")

**Status:** Draft
**Priority:** High
**Owner:** KaiDetect Product + Engineering
**Created:** 2026-01-31
**Last Updated:** 2026-01-31

---

## Overview

### Summary
Define a stable taxonomy of reason codes (rules, ML drivers, quality/laundering signals) and a corresponding explanation library that produces consistent, plain-language narratives for analysts and customers.

### No-Ambiguity Requirements (Must)
This library enforces **strict language rules** so outputs are never misleading:
- We separate **facts** from **inferences**.
- We never use "100%" language for pixel/ML inferences.
- We never label something "fraud" (policy decisions belong to the customer).
- We tie explanations to **where** (regions/masks) when a reason code requires localization.

Evidence grades A/B/C/D/E are defined in `features/signal-reliability-and-evidence-grading.md`.
Rule definitions (including rule class and max evidence grade) are defined in `features/rule-library-v1.md`.

### Problem Statement
Even with great detection, trust fails if explanations are inconsistent or too technical. Reason codes must be:
- stable over time (auditable),
- mapped to human explanations,
- and tied to localization artifacts ("where") when possible.

### Goals
- Provide a canonical list of reason codes and categories.
- Provide explanation templates that are safe, non-accusatory, and actionable.
- Provide "probable alternatives" templates for uncertainty.

### Non-Goals
- Expose model internals that are unstable or not interpretable.

---

## Functional Requirements

### Canonical Reason Code Schema (Strict)
Reason codes come from two sources:
1) **Rule reason codes**: `code` must match a `rule_library_v1` rule `id` exactly.
2) **System reason codes**: `code` starts with `SYSTEM_` and is defined explicitly in this doc.

Every reason code entry must define:
- `code` (stable id)
- `source` (`rule` | `system`)
- `category` (must match rule category when `source=rule`)
- `severity` (info/warn/strong)
- `reliability_class` (`FACT[A]`|`FACT[B]`|`GATE[E]`|`IND[C]`|`IND[D]`) from `features/rule-library-v1.md`
- `max_evidence_grade` (A/B/C/D/E) from `features/rule-library-v1.md`
- `requires_localization` (true/false) from the rule output requirements
- `language_rules`
  - `allowed_phrasing_by_grade` (A/B/C/D/E)
  - `forbidden_phrases_global` (always forbidden)
- `templates`
  - `default_explanation`
  - `what_we_saw`
  - `why_it_matters`
  - `probable_alternatives`
  - `recommended_next_steps`

Rule-backed reason code entries should be generated from `features/rule-library-v1.md` where possible, to avoid drift.

Example (rule-backed):
```json
{
  "code": "NOISE_RESIDUAL_MISMATCH_ROI",
  "source": "rule",
  "category": "noise_texture",
  "severity": "strong",
  "reliability_class": "IND[C]",
  "max_evidence_grade": "C",
  "requires_localization": true,
  "language_rules": {
    "allowed_phrasing_by_grade": {
      "C": ["high confidence evidence of editing", "very likely edited"],
      "D": ["suspicious", "possible editing"],
      "E": ["insufficient evidence"]
    },
    "forbidden_phrases_global": ["100%", "proven", "fraud", "scam", "fake", "forged"]
  },
  "templates": {
    "default_explanation": "The highlighted region has a different noise texture than the surrounding label.",
    "what_we_saw": "Noise/grain patterns differ inside the highlighted region compared to nearby pixels.",
    "why_it_matters": "Edits often disrupt natural camera noise and texture consistency.",
    "probable_alternatives": ["heavy compression", "glare/reflection", "blur/out-of-focus"],
    "recommended_next_steps": ["request the original photo", "request a retake with the field in focus"]
  }
}
```

### Language Matrix (Allowed Terms by Evidence Grade)

Global rule:
- **Never** use "fraud", "scam", "fake", "forged", "lying", or "stolen" in system outputs.

#### Grade A (Hard Cryptographic Integrity)
Allowed:
- "verified", "cryptographically verified", "integrity verified"
- "integrity check failed", "binding invalid" (with transcoding caveat when appropriate)
Forbidden:
- "real photo", "truthful", "authentic scene"

#### Grade B (Hard System Facts)
Allowed:
- "observed", "detected", "present", "missing"
- "exact match to prior submission" (byte-identical)
Forbidden:
- "edited" (as a conclusion), "tampered" (as a conclusion), "AI-generated" (as a conclusion)

#### Grade C (High Confidence Forensic Corroboration)
Allowed:
- "very likely edited", "high confidence evidence of manipulation"
Forbidden:
- "proven", "guaranteed", "100%"

#### Grade D (Indicative Evidence)
Allowed:
- "suspicious", "possible editing", "indications of manipulation"
Forbidden:
- "very likely" unless the grade is C

#### Grade E (Insufficient Evidence)
Allowed:
- "insufficient evidence to determine", "cannot determine from this image"
Forbidden:
- any claim of clean/tampered/AI-generated

### Localization Language Rules

If `requires_localization=true`:
- The explanation must include a `where` anchor (box/mask region), or
- include the explicit caveat: "Location unavailable due to insufficient evidence/artifact retention."

### Output Contract
The analysis output should include:
- reason codes (stable)
- rendered explanations (from the library)
- “probable alternatives” and “next steps”
- and region anchors (`where`) when available

### Acceptance Criteria
- [ ] Every surfaced reason code has a human explanation template.
- [ ] Explanations avoid accusing language by default (policy-safe).
- [ ] Explanations are consistent across API and console.
- [ ] For `source=rule`, `reliability_class` and `max_evidence_grade` match `features/rule-library-v1.md`.
- [ ] Explanations follow the allowed language for the final `evidence_grade` (A/B/C/D/E).
- [ ] Localization-required reason codes always include `where` or an explicit "location unavailable" caveat.

---

## Technical Implementation

### Architecture Overview
Store the explanation library as a versioned bundle (data-driven). Rendering code takes:
- reason codes,
- localization anchors,
- workflow/domain context,
and produces:
- a short evidence summary and a detailed report.

Rendering algorithm (deterministic):
1. Determine `evidence_grade` (from decisioning).
2. For each reason code:
   - load rule-backed template (or system template),
   - enforce allowed phrasing for this evidence grade,
   - attach `where` if required,
   - attach `probable_alternatives` and `recommended_next_steps`.
3. Deduplicate/merge reasons that refer to the same region and category.
4. Output:
   - a concise summary (top 3-5),
   - a detailed list (all, if requested by debug/advanced mode).

### Components Affected
- Explanation library bundle store.
- Evidence renderer (template selection and filling).
- API schema (explainability payload).

---

## Edge Cases & Error Scenarios

### Edge Cases
1. **Multiple reasons same region**
   - Merge explanations to avoid spam; show top 3-5 most helpful reasons.

2. **No localization**
   - Provide non-spatial explanation with explicit caveat.

---

## References

- PRD: `PRD.md`
- Related: `features/evidence-reporting-and-explainability.md`, `features/analysis-api.md`
- Evidence grades: `features/signal-reliability-and-evidence-grading.md`
- Rule source of truth: `features/rule-library-v1.md`
