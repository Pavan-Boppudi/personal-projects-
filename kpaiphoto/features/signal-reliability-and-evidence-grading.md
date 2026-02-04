# Signal Reliability and Evidence Grading (No-Ambiguity Policy)

This document defines which signals are **hard facts** vs **probabilistic indications**, and how KaiDetect must talk about them. The goal is to remove ambiguity in *language* and *decision policy* even when the underlying world is probabilistic.

Important truth (non-negotiable):
- **Pixel-only forensics cannot be “100% perfect” in all cases.**
- The only truly “100%” signals are **cryptographic integrity/provenance signals** that verify a specific file (and even those do not prove the real-world scene is truthful).

So we separate:
- **Facts** (deterministic observations we can state without hedging), and
- **Inferences** (tampered/AI-generated judgments that must be probabilistic and evidence-backed).

---

## 1) Evidence Grades

KaiDetect must assign an `evidence_grade` and must only use language allowed by that grade.

### Grade A: Cryptographic Integrity Fact (Hard)
Definition:
- A cryptographic verification result that is deterministic (e.g., verified provenance manifest with valid binding to the asset bytes).

What we can say (allowed language):
- "Verified integrity signal present."
- "This file has/has not changed since signing (subject to binding rules)."

What we cannot say:
- "The claim is true" (provenance is not truth of content).

### Grade B: Deterministic System Fact (Hard)
Definition:
- A deterministic property of the submission or pipeline, not a tamper inference.
Examples:
- "Exact replay match found to prior submission (hash match)."
- "File type is PNG."
- "EXIF metadata is missing."

What we can say:
- "Fact: this image is an exact/near duplicate of a prior submission."
- "Fact: this is a screenshot-like PNG." (if screenshot detector is itself probabilistic, it is not Grade B; see Grade C/D)

What we cannot say:
- "Fraud" purely from a replay match (reuse can be legitimate).

### Grade C: Strong Forensic Corroboration (High Confidence, Not 100%)
Definition:
- 2+ independent forensic categories corroborate **in the same localized region**, and quality/laundering checks do not invalidate the result.
Examples of independent categories:
- compression + noise_texture
- noise_texture + edges_blending
- copy_move + compression

Allowed language:
- "Very likely edited"
- "High confidence manipulation evidence"

Disallowed language:
- "Proven tampered" / "100% tampered"

### Grade D: Indicative Forensic Evidence (Medium)
Definition:
- One strong category triggers OR multiple weak triggers without strong corroboration, OR laundering is likely.

Allowed language:
- "Suspicious"
- "Indications of possible editing"
- "Recommend review / request more proof"

### Grade E: Insufficient Evidence (Low)
Definition:
- Input quality too low, laundering too strong, ROI missing/occluded, or signals conflict strongly.

Allowed language:
- "Insufficient evidence to determine"
- "Request a new photo / original file"

Disallowed language:
- Any tamper/clean claim.

---

## 2) Signal Classes (Hard Facts vs Inferences)

### 2.1 Hard Facts (Deterministic)
These are safe to state as facts:

- **File properties**
  - format (JPEG/PNG/WebP)
  - pixel dimensions
  - color mode (RGB/RGBA)
  - byte size

- **Pipeline validity**
  - decode success/failure
  - corrupt/truncated detection
  - rule bundle version, model version, decision version

- **Replay / reuse**
  - exact match by cryptographic hash (same bytes)
  - near match by perceptual similarity is NOT hard fact; it is an inference (Grade D/C depending on calibration)

- **Provenance verification outcomes** (when available)
  - verified/unverified/failed status (Grade A/B depending on scheme)

### 2.2 Inferences (Always Probabilistic)
These are never 100%:
- "This image is edited"
- "This image is AI-generated"
- "This region was edited"
- "Screenshot laundering occurred" (unless you define screenshot strictly as file type + OS capture markers, which is still not universal)

These must be expressed as:
- calibrated probabilities, and
- evidence-backed explanations (reason codes + localization where possible).

---

## 3) Which Signals Can Be “100% Reliable”?

Only in these narrow cases:

1. **Cryptographic provenance verified with valid binding** (Grade A)
   - 100% reliable about the integrity of the bytes with respect to that provenance system.
   - Not 100% about truthfulness of claims or whether prior editing occurred outside the asserted chain.

2. **Exact replay match by cryptographic hash** (Grade B)
   - 100% reliable that the bytes match a previous submission.
   - Not 100% that it is fraud (policy decision).

Everything else in pixel forensics is best treated as Grade C/D/E depending on corroboration and quality.

---

## 4) No-Ambiguity Output Policy (What the API Must Provide)

Every analysis must include:
- `facts`: deterministic observations (Grade A/B items)
- `inferences`: probabilities (`P(clean/tampered/ai_generated/ai_edited)`)
- `evidence_grade`: A/B/C/D/E
- `reason_codes` + `explanations`
- `probable_alternatives` + `caveats`
- `localization` artifacts (mask/heatmap/regions) when `P(tampered)` or `P(ai_edited)` is high

Example structure:
```json
{
  "facts": {
    "format": "jpeg",
    "width": 3024,
    "height": 4032,
    "provenance": { "status": "not_present" },
    "replay": { "status": "no_match" }
  },
  "inferences": {
    "probabilities": { "clean": 0.03, "tampered": 0.94, "ai_generated": 0.01, "ai_edited": 0.02 }
  },
  "evidence_grade": "C",
  "explainability": { "reason_codes": ["..."], "probable_alternatives": ["..."], "caveats": ["..."] }
}
```

---

## 5) Decision Policy (No “Perfect” Claims)

Operational rules:
- **Auto punitive action** (block/deny) is only allowed when:
  - evidence_grade is A (integrity violation) OR
  - evidence_grade is C with strict thresholds AND corroboration across independent categories AND customer opt-in.
- Otherwise: route to review / request more proof.

This ensures we can be strict without claiming false certainty.

---

## References

- Related: `features/reason-code-taxonomy-and-explanation-library.md`
- Related: `features/scoring-decisioning-and-routing.md`
- Related: `features/provenance-and-watermark-verification.md`

