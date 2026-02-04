# Policy Simulator and Threshold Tuning (Cost Curves, Guardrails)

**Status:** Draft
**Priority:** Medium
**Owner:** KaiDetect Product + ML
**Created:** 2026-01-31
**Last Updated:** 2026-01-31

---

## Overview

### Summary
Provide tools and reports to tune thresholds safely per workflow, using calibrated probabilities, cost curves, and guardrails to avoid harmful false positives.

### Problem Statement
"99% accuracy" is not enough for operational decisions. Customers need to choose thresholds based on:
- fraud loss prevented,
- customer experience harm (false denials),
- review capacity,
- and base rates that change over time.

### Goals
- Support workflow-specific threshold selection and change management.
- Provide preview of impact before applying changes (flag rate, expected errors).
- Provide guardrails for auto-actions (stricter thresholds, corroboration requirements).

### Non-Goals
- Encode customer policies directly; KaiDetect provides tools and recommendations.

---

## Functional Requirements

### Threshold Reports
For each workflow/domain pack:
- ROC/PR curves using validated datasets.
- Precision at candidate thresholds (especially at "auto action" threshold).
- Expected flag rates and review volume impact.

### Cost Curves
Allow customers to input cost assumptions:
- cost(false_positive) vs cost(false_negative)
- review cost per case
and compute recommended thresholds.

### Guardrails
Enforce constraints like:
- auto-action requires >=99% precision target AND corroboration across independent categories
- auto-action disabled by default; explicit enablement required

### Acceptance Criteria
- [ ] Threshold changes are audited and can be rolled back.
- [ ] Reports include base rate assumptions and sample sizes.
- [ ] Guardrails prevent unsafe automation by default.

---

## Integration Points

- **Decisioning:** consumes selected thresholds and guardrails.
- **Evaluation suite:** provides curves and metrics.
- **Monitoring:** detects drift and triggers re-tuning prompts.

---

## References

- PRD: `PRD.md`

