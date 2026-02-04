# Replay Attack Detection and Image Fingerprinting (Reused Proof)

**Status:** Draft
**Priority:** Medium
**Owner:** KaiDetect Engineering + Product
**Created:** 2026-01-31
**Last Updated:** 2026-01-31

---

## Overview

### Summary
Detect when the same (or near-identical) image is reused across multiple claims ("replay attacks") by computing robust image fingerprints and performing tenant-scoped similarity search.

### Facts vs Inferences (No-Ambiguity)
- Exact match by cryptographic hash is a **fact** (same bytes).
- Near-duplicate matching is an **inference** (similarity threshold) and must not be treated as proof of fraud by itself.

### Problem Statement
Some fraud is not about editing; it is about reuse. Attackers submit the same proof repeatedly (or slightly modified via crop/resize/recompress) across claims. This can be caught reliably with perceptual fingerprints, and it complements tampering detection.

### Goals
- Compute robust fingerprints resilient to resize/crop/recompression.
- Detect exact and near-duplicate submissions.
- Provide evidence links to prior analyses/cases (tenant-scoped, privacy-controlled).

### Non-Goals
- Cross-tenant global matching by default (must be explicitly enabled and privacy-reviewed).

---

## User Stories

### Primary User Story
**As a** fraud analyst
**I want to** know if this proof image (or a near-duplicate) has been used before
**So that** I can flag organized fraud and reduce repeat losses.

---

## Functional Requirements

### Core Functionality
- Compute fingerprints:
  - perceptual hash variants (pHash/aHash/dHash style)
  - keypoint descriptors (optional, for stronger near-duplicate matching)
- Store fingerprints with analysis metadata under tenant retention controls.
- Query for matches on ingestion:
  - exact match
  - near match within similarity threshold(s)
- Return match evidence:
  - matched analysis IDs (and optionally case IDs if provided)
  - match score and transformation hints (cropped/resized)

### Output Contract (API)
```json
{
  "replay_detection": {
    "status": "no_match|near_match|exact_match|not_enabled",
    "best_match": {
      "analysis_id": "prev-...",
      "match_score": 0.93,
      "notes": "Near-duplicate match consistent with crop/recompression."
    }
  }
}
```

### Acceptance Criteria
- [ ] Matching is tenant-scoped by default.
- [ ] Similarity thresholds are configurable per workflow.
- [ ] Absence of matching does not reduce suspicion for tampering; it is a separate signal.

---

## Technical Implementation

### Architecture Overview
Fingerprinting runs during analysis intake:
1. Normalize image.
2. Compute fingerprints.
3. Query a similarity index for nearest neighbors.
4. Attach replay signal to analysis results and reason codes.

### Components Affected
- Fingerprint compute module.
- Similarity index (implementation choice).
- Storage and retention policy integration.

---

## Edge Cases & Error Scenarios

### Edge Cases
1. **Attacker adds noise/watermark to evade**
   - Use multiple fingerprints + keypoint matching to increase robustness.

2. **Collages**
   - Collages may partially match; return partial-match notes and avoid overconfidence.

---

## Test Cases

### Integration Tests
- [ ] Same image reused -> exact match.
- [ ] Cropped/resized/recompressed -> near match.
- [ ] Different image -> no match.

---

## References

- PRD: `PRD.md`
