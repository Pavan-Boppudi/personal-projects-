# OCR and Structured Field Consistency (Expiry Dates, Labels, Documents)

**Status:** Draft
**Priority:** High
**Owner:** KaiDetect Engineering + Product
**Created:** 2026-01-31
**Last Updated:** 2026-01-31

---

## Overview

### Summary
Extract and validate structured fields from images (expiry dates, batch numbers, printed labels, document dates/amounts) and cross-check them for consistency. This enables targeted ROI analysis, better localization, and stronger explanations: "the expiry date text region is inconsistent with surrounding print and fails formatting plausibility checks."

### Key Concepts (Plain Language)
- **OCR**: extracting text from an image.
- **ROI**: the region where the field lives (expiry date area, total amount field).
- **Field validation**: checking if the extracted field looks plausible (format, ranges, checksum where applicable).

### Facts vs Inferences (No-Ambiguity)
- OCR output is a **measurement** with confidence, not a guaranteed fact about the underlying printed text.
- Field validation results are **indicators**; they must not be the sole basis for a tampering claim.

### Problem Statement
Many high-value fraud patterns are "field edits": changing digits in an expiry date, amount, or batch number. Pixel forensics can flag inconsistencies, but pairing it with structured field extraction enables:
- better ROI targeting ("analyze only where the date is"),
- more precise localization,
- and higher-quality analyst explanations.

### Goals
- Detect and extract field candidates (best-before date, MFG date, batch/lot, price, document amounts/dates).
- Validate format plausibility and consistency where possible.
- Provide ROI hints and structured context for decisioning and evidence reporting.

### Non-Goals
- Guarantee correct OCR under all conditions (blur/glare/curved packaging).
- Replace customer business logic (some consistency checks are customer-specific).

---

## User Stories

### Primary User Story
**As a** fraud analyst
**I want to** see the extracted expiry date and where it was read from, with confidence
**So that** I can verify whether a suspicious edit is targeting that field.

### Additional User Stories
- As a risk manager, I want configurable field validation rules per domain/workflow.
- As a compliance analyst, I want document field extraction tied to an audit report.

---

## Functional Requirements

### Core Functionality
1. **ROI discovery**
   - Find likely field regions using templates and/or learned detectors.
   - Output: candidate boxes with confidence and field type.

2. **OCR extraction**
   - Extract text per ROI and compute OCR confidence.
   - Output: text + confidence + bounding boxes.

3. **Field validation**
   - Date format validation: `DD/MM/YY`, `MM/YY`, `YYYY-MM-DD`, etc.
   - Range validation: not impossible (e.g., month 13).
   - Domain constraints (optional): expiry after manufacturing date, not far in past/future (configurable per product category).
   - Document constraints (optional): amount formatting, currency symbols, checksum fields if applicable.

4. **Consistency checks**
   - Same field appearing twice should match (e.g., printed date repeated).
   - Font/baseline consistency within the ROI (helps detect digit replacement).

### Output Contract (API)
```json
{
  "fields": [
    {
      "field_type": "expiry_date|batch_number|amount|document_date|price",
      "text": "03/25",
      "ocr_confidence": 0.82,
      "validation": {
        "status": "pass|fail|unknown",
        "reasons": ["format_ok", "range_ok"]
      },
      "where": { "x": 120, "y": 260, "w": 180, "h": 80 }
    }
  ]
}
```

### Acceptance Criteria
- [ ] Returns field ROIs + extracted text when possible; otherwise returns `fields=[]` with an explanation.
- [ ] Field extraction never becomes the sole reason to label an image as tampered (OCR can be wrong).
- [ ] Field ROIs feed into localization and domain-pack rules for expiry date and document field edits.

---

## Technical Implementation

### Architecture Overview
ROI discovery + OCR runs as an optional stage (domain-pack controlled). Outputs are used by:
- rules engine (ROI-specific rules),
- localization (focus heatmaps on field ROIs),
- and evidence reporting (show extracted fields and where they came from).

### Components Affected
- **ROI Detector:** template-based and/or learned detectors.
- **OCR Engine:** extract text and confidence.
- **Validator:** domain/workflow configurable checks.

---

## Edge Cases & Error Scenarios

### Edge Cases
1. **Curved packaging**
   - ROI is warped; OCR confidence low; prefer "insufficient evidence" or request retake.

2. **Low-res thumbnails**
   - OCR unreliable; do not overclaim.

3. **Multiple date-like strings**
   - Return multiple candidates with confidences; do not guess the "true" expiry date without context.

### Error Scenarios
1. **OCR engine failure**
   - Degrade gracefully: still run pixel forensics; omit field outputs; add caveat.

---

## Test Cases

### Integration Tests
- [ ] Expiry-date edits: extracted ROI overlaps the edited digits; OCR returns candidate text.
- [ ] Document edits: date/amount ROIs extracted and included in the report.
- [ ] Glare cases: OCR confidence low; caveats included.

---

## References

- PRD: `PRD.md`
- Related: `features/domain-specific-fraud-checks.md`, `features/manipulation-localization-and-ai-marking.md`
