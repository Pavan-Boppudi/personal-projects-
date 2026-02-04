# Forensics Rule Engine and Rule Library (Rules-First Baseline)

**Status:** Draft
**Priority:** Critical
**Owner:** KaiDetect Engineering + Product
**Created:** 2026-01-31
**Last Updated:** 2026-01-31

---

## Overview

### Summary
Implement a deterministic "rules engine" that evaluates a large library of forensic rules (pixel-first, metadata as weak/optional) and produces consistent, auditable outputs: reason codes, strengths, suspect regions, and a rule-based risk score.

### Facts vs Inferences (No-Ambiguity)
- **Facts**: deterministic observations (e.g., input unreadable, exact replay hash match, provenance verification status).
- **Inferences**: "tampered/AI-edited/AI-generated" judgments are always probabilistic and must use evidence grades (A/B/C/D/E).

Rule reliability classes are defined in `features/rule-library-v1.md` and evidence grades in `features/signal-reliability-and-evidence-grading.md`.

### Key Concepts (Plain Language)
- **Pixel**: the smallest unit of an image. A photo is a grid of pixels.
- **Channel**: one component of pixel color (typically R, G, B).
- **JPEG blocks (8x8)**: JPEG compresses images in 8x8 pixel blocks; edits + resaves often create block/compression inconsistencies.
- **Noise**: natural camera grain; edits often break noise consistency.
- **Laundering**: resaving/cropping/screenshotting/recapturing to hide artifacts.

### Problem Statement
Before using ML, KaiDetect needs a strong baseline that catches common fraud patterns with explainable evidence. A rules-first approach:
- is easier to trust and audit,
- is easier to tune per workflow,
- and provides stable reason codes that analysts can learn.

### Goals
- Create a versioned rule library (dozens+) organized by independent evidence categories.
- Evaluate rules safely with preconditions (format/quality/ROI).
- Output structured results suitable for scoring, evidence reporting, and monitoring.

### Non-Goals
- Replace all ML; ML can be added later as an additional signal.
- Make absolute authenticity claims when evidence is insufficient.

---

## User Stories

### Primary User Story
**As a** fraud analyst
**I want to** see clear, repeatable reasons why an image was flagged (not just a score)
**So that** I can make fast and defensible decisions.

### Additional User Stories
- As a risk manager, I want to tune thresholds and enable/disable rules per workflow without code changes.
- As an engineer, I want rule outputs to be deterministic and versioned for audit and regression testing.

---

## Functional Requirements

### Core Functionality
The rules engine:
1. Receives a normalized image + a signal manifest (from signal extraction).
2. Selects a rule set based on workflow/domain pack.
3. Evaluates rules with explicit preconditions.
4. Emits a rule evaluation report:
   - triggered rules, strengths (0..1), and notes
   - suspect regions when applicable
   - category coverage and quality caveats

### Rule Output Schema (Suggested)
```json
{
  "rule_library_version": "rules-v1",
  "rules": [
    {
      "rule_id": "JPEG_RECOMP_LOCAL_INCONSISTENT",
      "category": "compression",
      "triggered": true,
      "strength": 0.83,
      "notes": "Region shows compression behavior inconsistent with surrounding label.",
      "region": { "x": 120, "y": 260, "w": 180, "h": 80 }
    }
  ],
  "coverage": {
    "categories_evaluated": ["compression","noise","edges","color"],
    "categories_triggered": ["compression","noise"],
    "quality_flags": ["heavy_recompression"]
  }
}
```

### Rule Categories (Independent Evidence)
Rules must declare one category:
- `quality` (blur, resolution, heavy compression)
- `laundering` (screenshot, recapture)
- `metadata` (weak signals only)
- `compression` (JPEG recompression, block artifacts)
- `noise_texture`
- `copy_move`
- `edges_blending`
- `color_illumination`
- `resampling_geometry`
- `domain_specific` (expiry ROI, defect insertion, document fields)
- `ocr_fields` (field extraction/validation signals; never standalone tamper proof)
- `provenance` (verification results; absence is never suspicious)
- `replay` (near-duplicate reuse signals)

### Corroboration Requirements
The engine must support constraints like:
- do not allow a "high confidence tampered" outcome unless >= 2 independent categories trigger above a threshold, OR one "high-confidence" rule triggers (explicitly marked).

### Acceptance Criteria
- [ ] Each rule has: `rule_id`, `category`, `preconditions`, `severity`, and a plain-language `notes` template.
- [ ] Rules can be enabled/disabled and threshold-tuned per tenant/workflow via configuration.
- [ ] Rule evaluation is deterministic for the same image + versions.
- [ ] Outputs include `rule_library_version` and are stable across deployments.

---

## Technical Implementation

### Architecture Overview
Rules are declared in a data-driven format (YAML/JSON) and evaluated by a deterministic engine. The engine consumes precomputed signals when possible (for speed) and can request additional computations for specific rules (bounded by time budgets).

### Components Affected
- **Rule Engine Runtime:** evaluates rules and produces a report.
- **Rule Library Store:** versioned, signed rule bundles.
- **Config Service:** per-tenant/workflow enablement and thresholds.
- **Signal Extraction:** provides reusable features to avoid recomputing per rule.

### Data Model Changes
```text
rule_evaluations
  - analysis_id: string
  - rule_library_version: string
  - evaluation_json: json
  - created_at: timestamp
```

### API Changes
Expose rule results in analysis output:
```text
analysis.result.rule_evidence (optional advanced view)
analysis.evidence_summary.top_signals (derived from triggered rules)
```

### Dependencies
- A safe config distribution mechanism.
- A regression test harness (see `features/adversarial-evaluation-and-regression-suite.md`).

---

## Integration Points

### Existing Features
- **Signal Extraction and Normalization:** primary input to rules.
- **Scoring, Decisioning, and Routing:** consumes triggered rules/reason codes.
- **Evidence Reporting:** renders plain-language notes and region highlights.
- **Monitoring and Drift:** tracks rule hit rates and distribution shifts.

### Backward Compatibility
- Additive rule additions are allowed within a version.
- Rule removals/semantic changes require a new `rule_library_version`.

---

## Edge Cases & Error Scenarios

### Edge Cases
1. **Non-JPEG image**
   - **Scenario:** PNG uploaded; JPEG-specific rules may not apply.
   - **Expected Behavior:** Mark those rules as `not_applicable` (or not evaluated) and avoid misleading triggers.
   - **Handling:** Include a `coverage` note.

2. **Heavily laundered image**
   - **Scenario:** Screenshot or recapture reduces evidence.
   - **Expected Behavior:** Increase `quality_flags`, reduce confidence, recommend additional proof.

### Error Scenarios
1. **Rule bundle invalid**
   - **Trigger:** Bad config schema or signature mismatch.
   - **User Impact:** Analysis must fail safe.
   - **Error Message:** "Configuration error. Please contact support."
   - **Recovery:** Roll back to last known good rules version.

### Validation Rules
- All thresholds within [0,1].
- Rule IDs unique; categories valid; notes present.

---

## Test Cases

### Unit Tests
- [ ] Rule parsing/validation (schema, uniqueness).
- [ ] Deterministic evaluation for fixed inputs.
- [ ] Preconditions prevent invalid execution (e.g., JPEG-only rules on PNG).

### Integration Tests
- [ ] Expiry-date edit set triggers compression + noise rules in ROI.
- [ ] Copy-move set triggers copy_move rules with correct region.
- [ ] Screenshot-laundered set triggers laundering flags and reduces confidence.

### E2E Tests
- [ ] Analysis output includes top rule-based reason codes and a stable rules version.

### Performance Tests
- [ ] Rule evaluation stays within bounded time budget and scales with rule count.

### Security Tests
- [ ] Rule config changes require authorization and are audit logged.
- [ ] Rule bundle integrity is verified (signature/checksum).

---

## Rollout Plan

### Phases
1. **Phase 1:** Ship rules-v1 with a focused set for expiry-date edits + basic laundering + copy-move.
2. **Phase 2:** Expand to a broad rule library (50+), add document-field rules and defect insertion rules.

### Feature Flags
- Enable rule sets per tenant/workflow.
- Canary new rule library versions.

### Rollback Strategy
- Roll back rule library pointer to previous version.

---

## References

- PRD: `PRD.md`
- Forensics techniques + starter rules: `photo_forensics.md`
- Rule catalog: `features/rule-library-v1.md`
- Related: `features/forensics-signal-extraction.md`, `features/scoring-decisioning-and-routing.md`
