# Domain-Specific Fraud Checks (Quick Commerce + Documents)

**Status:** Draft
**Priority:** High
**Owner:** KaiDetect Product + ML
**Created:** 2026-01-31
**Last Updated:** 2026-01-31

---

## Overview

### Summary
Provide domain-aware detectors and evidence templates ("domain packs") that focus analysis on the fraud patterns customers actually see (e.g., expiry-date edits, altered labels, added worms/rot, edited bank document fields).

### Key Concepts (Plain Language)
- **ROI (region of interest)**: the part of the image that matters (e.g., the expiry-date area on a label).
- **Domain pack**: a bundle of enabled rules + thresholds + evidence language for a workflow (refund vs. KYC).

### Problem Statement
Generic tampering detection can flag anomalies but may miss domain-specific attacks or produce evidence that is not actionable. For example, expiry-date edits are often localized and require ROI-sensitive analysis; food defect fraud often uses AI to add defects that look plausible but leave localized inconsistencies.

### Goals
- Support configurable domain packs that tailor detection, thresholds, and evidence to a workflow.
- Improve detection quality for high-impact fraud patterns by focusing on domain ROIs and context.
- Provide plain-language evidence templates aligned to the domain (refund vs. compliance).

### Non-Goals
- Replace customer policy (KaiDetect detects risk and provides evidence, not policy outcomes).
- Solve general computer vision product classification (only what is needed for fraud checks).

---

## User Stories

### Primary User Story
**As a** fraud operations analyst for quick commerce
**I want to** detect common refund fraud patterns (expiry-date edits, rotten/worm additions)
**So that** I can act quickly with evidence that maps to our policy.

### Additional User Stories
- As a compliance analyst, I want document-field tampering checks that produce audit-ready evidence.
- As a risk manager, I want to enable/disable specific fraud checks per workflow.

---

## Functional Requirements

### Core Functionality
Domain packs define:
- domain-specific ROI detection (e.g., likely expiry date region on packaging),
- specialized checks (e.g., text/label consistency, defect insertion likelihood),
- threshold presets (safe defaults),
- and evidence templates (explanations and recommended next steps).

In the rules-first approach, a domain pack is primarily a **configured subset of the rule library**, plus ROI guidance and evidence wording. ML can be added later as a supplemental signal inside the same pack.

Initial domain packs:
- **Quick Commerce / Food Delivery**
  - expiry date / best-before edits
  - label text edits / batch number edits
  - added defects: worms, rot, mold, bruising
  - suspicious cropping/occlusion around key areas
- **Documents (Banking / KYC)**
  - edited dates, amounts, identity fields
  - splicing between templates
  - evidence formatting for compliance workflows

Many of these checks become significantly stronger when paired with:
- ROI discovery (where is the expiry date field?)
- OCR extraction + validation (what date does it claim?)

### User Flow
1. Customer sets `context.domain` and `context.workflow` when creating an analysis.
2. Pipeline selects appropriate domain pack(s) and runs ROI-aware checks.
3. Results include additional domain signals and domain-specific evidence notes.
4. Decisioning uses domain thresholds and routing defaults.

### Acceptance Criteria
- [ ] Domain pack selection is explicit (based on provided context) with a safe fallback to "generic" mode.
- [ ] Each enabled fraud check produces a signal with a clear name and notes.
- [ ] Domain pack can be configured per tenant/workflow (enable/disable checks; set thresholds).
- [ ] Evidence report includes domain-specific language and recommended next actions.

---

## Technical Implementation

### Architecture Overview
Domain packs are configuration + optional models/rules that run after normalization and baseline signal extraction. They can add new signals, ROIs, and evidence templates, and can influence scoring weights and thresholds.

### Components Affected
- **Config Service:** domain pack enablement and per-tenant overrides.
- **Domain Pack Runner:** runs ROI detection and specialized checks.
- **Evidence Reporter:** selects domain templates and renders domain-specific notes.
- **Decisioning Engine:** applies domain-specific thresholds and weights.

### Data Model Changes
```text
tenant_domain_config
  - tenant_id: string
  - workflow: string (e.g., "refund", "kyc")
  - domain_pack: string (e.g., "quick-commerce")
  - enabled_checks: json
  - threshold_overrides: json
  - updated_at: timestamp
```

### API Changes
```http
POST /v1/analyses
  context: {
    "domain": "quick-commerce" | "documents",
    "workflow": "refund" | "warranty" | "kyc",
    "case_id": "..."
  }
```

### Dependencies
- Optional OCR/region detection tooling (if used for ROI guidance).
- Domain evaluation datasets per pack.

---

## Integration Points

### Existing Features
- **Forensics Signal Extraction:** uses baseline signals; domain checks can add corroboration.
- **Forensics Rule Engine and Rule Library:** domain packs primarily configure which rules run, with what thresholds, and how results are phrased.
- **OCR and Structured Field Consistency:** provides field ROIs and extracted text to target rules/localization for expiry dates and document fields.
- **AI-Generated and Edited Image Detection:** domain checks can prioritize certain regions for localization (Phase 2).
- **Decisioning, Thresholds, and Routing:** domain packs provide presets and weights.
- **Evidence Reporting and Explainability:** domain templates drive analyst-facing explanations.

### Affected Workflows
- Refund automation and review routing.
- Compliance case documentation.

### Backward Compatibility
- Domain packs are opt-in via context; default behavior remains generic mode.
- Adding new checks is additive; existing check names must remain stable.

---

## Edge Cases & Error Scenarios

### Edge Cases
1. **Wrong domain context**
   - **Scenario:** Customer sends "documents" image with domain "quick-commerce".
   - **Expected Behavior:** Avoid overconfident domain-specific claims.
   - **Handling:** Domain pack runner can include a "domain_mismatch_suspected" signal and fall back to generic checks.

2. **Occluded ROI**
   - **Scenario:** Expiry date region is cropped out or covered by glare.
   - **Expected Behavior:** Return "insufficient evidence" for that check; do not force a guess.
   - **Handling:** Provide remediation: "request another photo with expiry date visible."

### Error Scenarios
1. **OCR/model component failure**
   - **Trigger:** Optional OCR/ROI model fails.
   - **User Impact:** Reduced evidence for domain checks.
   - **Error Message:** Not user-facing; surfaced as "some checks unavailable."
   - **Recovery:** Disable component; fallback to generic signals.

### Validation Rules
- Domain values restricted to known enum values; unknown -> generic.
- Workflow values restricted to configured workflows per tenant.

### Boundary Conditions
- Domain pack may be disabled for a tenant; ensure deterministic fallback.

---

## Test Cases

### Unit Tests
- [ ] Domain selection logic based on context (including fallback).
- [ ] Configuration overrides applied per tenant/workflow.

### Integration Tests
- [ ] Quick commerce: expiry date edit cases produce ROI signal and evidence note.
- [ ] Quick commerce: AI-added defect cases produce defect insertion signals.
- [ ] Documents: edited fields produce document tamper signals and compliance-style evidence.

### E2E Tests
- [ ] End-to-end: analysis request with `domain=quick-commerce` includes domain evidence in result.

### Performance Tests
- [ ] Domain checks do not exceed per-image latency budget; timeouts degrade gracefully.

### Security Tests
- [ ] Tenant configuration isolation: tenant A cannot read tenant B domain configs.

---

## UI/UX Considerations

### User Interface Changes
Console should show which domain pack was applied, and allow filtering evidence by check category (expiry date, label, defects, document fields).

### User Experience Flow
Analyst sees domain-specific recommended next steps, such as:
- "Request a new photo showing the expiry date clearly"
- "Escalate for secondary verification due to likely AI edit in defect region"

### Accessibility Requirements
Evidence and instructions must be readable and not rely solely on color.

### Mobile/Responsive Considerations
ROI highlights must be viewable on small screens.

---

## Security & Privacy

### Authentication Requirements
Handled by API feature.

### Authorization Rules
Domain configs are tenant-scoped; only authorized roles can modify them.

### Data Privacy
Domain packs must not require additional PII. If a domain check needs context, it should accept minimal, non-PII fields.

### Audit Logging
Log config changes: who changed which checks/thresholds and when.

---

## Performance Considerations

### Expected Load
Same as analysis volume; some packs may add extra compute.

### Performance Requirements
- Pack runner stage must support per-check time budgets.

### Optimization Strategies
- Run only enabled checks.
- Cache ROI detection results for downstream stages (e.g., evidence rendering).

---

## Monitoring & Observability

### Metrics to Track
- Usage of domain packs by tenant/workflow.
- Per-check hit rates and error/timeout rates.
- Impact on decision distributions and outcomes.

### Alerts
- Sudden spike in a specific check triggering (possible new attack pattern or false positive regression).

### Logging
Structured logs include domain/workflow and enabled checks (no raw content).

---

## Rollout Plan

### Phases
1. **Phase 1:** Quick commerce pack with expiry-date + laundering checks and evidence templates.
2. **Phase 2:** Add defect insertion checks and document pack.

### Feature Flags
- Enable packs per tenant; enable individual checks within packs.

### Rollback Strategy
- Disable problematic checks; revert thresholds to safe defaults; fall back to generic mode.

---

## Open Questions

- [ ] Which quick commerce fraud patterns should be prioritized first (expiry dates vs. defects vs. label edits)?
- [ ] What minimum evidence is required before recommending "block/deny" actions in each workflow?

---

## References

- PRD: `PRD.md`
- Related: `features/forensics-signal-extraction.md`, `features/ai-generated-and-edited-image-detection.md`
