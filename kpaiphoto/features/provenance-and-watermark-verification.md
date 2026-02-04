# Provenance and Watermark Verification (C2PA, Content Credentials, Watermarks)

**Status:** Draft
**Priority:** Medium
**Owner:** KaiDetect Engineering + Security/Privacy
**Created:** 2026-01-31
**Last Updated:** 2026-01-31

---

## Overview

### Summary
Verify cryptographic provenance (when present) and detect known watermark/provenance systems to strengthen decisions about whether an image is authentic, edited, or AI-generated. This is a **high-trust positive signal** when present, but its absence must not be treated as suspicious because many platforms strip metadata.

### Facts vs Inferences (No-Ambiguity)
- Signature verification and binding outcomes are **facts** about what was verified.
- Provenance does not prove "truth of scene"; it only supports integrity/history claims within the provenance scheme.

### Why This Matters
Pixel forensics is powerful but probabilistic. Provenance systems can provide tamper-evident histories when images were captured/edited in compliant pipelines. This complements forensic detection, especially for "fully AI-generated" content where classic signals can be ambiguous.

### Provenance Systems (Examples)
- **C2PA / Content Credentials**: signed manifests attached to assets that can be verified against trust lists.
- **Soft binding** approaches: watermarking or fingerprint lookup to recover manifests when not embedded.
- **Model-specific watermarks**: some providers embed imperceptible watermarks in AI-edited/generated media (availability and verification tooling varies).

### Goals
- Detect and verify provenance manifests when present.
- Expose verification outcomes in a safe, explainable way.
- Use provenance as a strong positive signal (when verified) without penalizing absence.

### Non-Goals
- Treat provenance as a universal truth source; provenance indicates integrity of the manifest and its binding, not "truthfulness" of claims.

---

## User Stories

### Primary User Story
**As a** compliance analyst
**I want to** see whether an image has verifiable provenance and whether it has been modified since signing
**So that** I can rely on cryptographic integrity signals where available.

### Additional User Stories
- As a fraud analyst, I want provenance to reduce manual review for low-risk cases (when verified).
- As a security stakeholder, I want provenance verification to respect privacy and avoid user harm.

---

## Functional Requirements

### Core Functionality
For each analyzed image, attempt to extract and verify:
- provenance manifests (embedded or discoverable by configured methods),
- signature validity,
- trust status of signer (configurable trust lists),
- manifest binding validity to the asset (hash match / watermark binding where used),
- and a summarized history (capture, edits) when available.

### Output Contract (API)
```json
{
  "provenance": {
    "status": "not_present|present_unverified|verified|verification_failed",
    "scheme": "c2pa|other",
    "signer_trust": "unknown|trusted|untrusted",
    "binding": "unknown|valid|invalid",
    "summary": {
      "has_capture_assertion": true,
      "has_edit_assertion": true,
      "asserted_ai_used": true
    },
    "caveats": [
      "provenance_can_be_stripped_by_platforms",
      "provenance_is_not_a_truth_judgment"
    ]
  }
}
```

### Decisioning Interaction
- If `provenance.status == verified` and `binding == valid`, this can reduce `P(tampered)` and increase confidence for "clean" decisions.
- If `provenance.status == not_present`, do not increase suspicion.
- If `verification_failed` or `binding == invalid`, treat as a strong signal that the file changed since signing (but still consider alternative explanations like transcoding).

### Acceptance Criteria
- [ ] Provenance verification is deterministic and versioned.
- [ ] Absence of provenance never increases risk by itself.
- [ ] When provenance is present, the system surfaces clear "what it means" and "what it doesn't mean."

---

## Technical Implementation

### Architecture Overview
Provenance verification runs as an optional stage:
1. Extract manifest or attempt discovery (if enabled).
2. Verify signatures and binding.
3. Produce a normalized provenance summary object.

### Components Affected
- **Extractor/Verifier:** parses manifests and verifies signatures.
- **Trust List Manager:** configurable trusted signers/roots.
- **API Schema:** returns provenance results.

---

## Edge Cases & Error Scenarios

### Edge Cases
1. **Platform stripping**
   - **Scenario:** Image came through a platform that removes provenance.
   - **Behavior:** `not_present`; do not penalize.

2. **Transcoding / resizing**
   - **Scenario:** A legitimate resize invalidates binding.
   - **Behavior:** `binding=invalid` + caveat: "platform transformation can break binding."

3. **Watermark present but not verifiable**
   - **Scenario:** A watermark scheme exists but a verifier is not available to us.
   - **Behavior:** Do not claim verification; return `present_unverified` with clear caveats.

### Error Scenarios
1. **Malformed manifests**
   - **Behavior:** `present_unverified` with `verification_failed` reason.

---

## Test Cases

### Integration Tests
- [ ] Verified provenance stays verified after no-op pipeline.
- [ ] Transcoding breaks binding and is reported clearly.

---

## References

- C2PA / Content Credentials (general concept)
