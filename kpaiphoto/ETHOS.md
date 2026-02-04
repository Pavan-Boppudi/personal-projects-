# Product ETHOS: KaiDetect

KaiDetect exists to restore trust in image-based decisions when metadata is unreliable and attackers can cheaply generate or edit convincing evidence. We serve fraud and risk teams in domains where a single manipulated image can trigger real-world harm: refunds/chargebacks in quick commerce and food delivery, warranty and insurance claims, and document fraud in banking and KYC workflows.

This ETHOS is how we make decisions when tradeoffs are hard (accuracy vs. speed, privacy vs. explainability, innovation vs. reliability). It is deliberately specific so it can be used in design reviews, incident retrospectives, and go-to-market choices.

## 1) Core Values

### Truth Over Certainty
We do not pretend to know what we cannot prove. We would rather return a calibrated probability with clear caveats than a confident-sounding binary answer that fails in the wild. When the evidence is weak, we design the product to route the case to additional checks or human review.

### Evidence, Not Vibes
Every detection decision must be supported by signals that can be tested, measured, and adversarially evaluated. When we improve performance, we require attribution (what changed, why it changed, and which slice improved) instead of celebrating headline metrics.

### Adversarial Realism
We assume motivated attackers, not accidental mistakes. We design for adaptive adversaries: prompt evolution, copycat manipulation strategies, re-encoding, rescaling, screenshotting, print-and-recapture, and "photo of a photo" laundering. We treat our own system as a target and continuously red-team it.

### Customer Trust Is the Product
Our customers use KaiDetect to make consequential decisions (refunds, denials, escalations, compliance investigations). We earn trust by being correct when it matters, transparent about uncertainty, predictable in behavior, and responsive in support.

### Privacy and Data Minimization by Default
We only collect what we need to detect tampering and to improve the system with explicit customer agreement. We design retention controls, deletion, and access logging as first-class capabilities, not enterprise add-ons.

### Explainability That Helps Humans Decide
Explainability is not a marketing diagram. Our outputs must help an investigator answer: "What is suspicious, why, how confident are we, and what should I do next?" We prioritize actionable evidence over overly technical artifacts.

### Operational Excellence
Fraud decisions operate in production. We value reliability, observability, and disciplined change management because regressions cost customers money, time, and trust.

## 2) Principles for Product Development

### Start With the Fraud Story
- We define an "attacker playbook" for every new use case (how the fraud works end-to-end, what constraints attackers face, and what signals they must disturb).
- We write user journeys for both the primary user (fraud analyst) and the subject (customer submitting proof) to understand incentives and error costs.

### Build a Multi-Signal System (No Single Point of Failure)
- We avoid dependence on any single signal class (EXIF, a single model, or one heuristic).
- We build layered defenses: metadata checks, pixel forensics, model-based detection, context consistency checks (where appropriate), and post-decision monitoring.

### Calibrate, Then Threshold
- We treat "score calibration" as a product feature. A raw model score is not a decision.
- We support domain-specific thresholds because the cost of false positives differs between a refund flow and a compliance investigation.

### Ship With Guardrails
- We ship new detection capabilities behind feature flags and with safe defaults.
- We require rollback plans and slice-based monitoring for every production release.

### Prefer Clear Failure Modes Over Silent Errors
- If we cannot analyze an image (unsupported format, too small, corrupted), we return explicit, stable error codes and recommended remediation steps.
- We avoid silent fallbacks that produce misleading "clean" results.

### Be Honest About Generalization
- We separate in-domain performance claims (validated on representative data) from out-of-domain expectations.
- We proactively warn when input distribution differs materially from training/evaluation distribution.

## 3) User-Centric Focus

### Our Primary User: Fraud and Risk Operators
They need fast, consistent decisions at scale, with the ability to drill into evidence for the hard cases. They are accountable for policy compliance and customer experience, and they are judged on both fraud loss and false-denial pain.

### Our UX Commitments
- **Time-to-decision matters:** provide a fast "triage view" first, then deeper evidence on demand.
- **Actionable outputs:** every result includes suggested next actions (approve, request more proof, escalate, deny with policy reference).
- **Slice visibility:** show performance and confidence by category (food quality, expiry-date area, document region, etc.) when available.
- **Auditability:** results must be reproducible given the same input and model version, and traceable to a specific evaluation lineage.

### Accessibility and Clarity
We use plain language in reports by default. Where technical terms are useful (e.g., "recompression artifacts"), we provide tooltips or short explanations so non-specialists can understand what they are seeing.

## 4) Quality Standards

These standards apply to any customer-facing deployment of KaiDetect. If we cannot meet them, we ship with explicit scope limitations.

### Detection Performance (Deployment-Ready Targets)
- **Primary objective:** achieve high precision at operationally-relevant recall for each supported domain.
- **Target baseline (per in-domain test set):**
  - **Precision:** >= 99.0% for "tampered/AI" flags at a customer-selected threshold.
  - **Recall:** >= 95.0% for high-impact tampering types in the domain (e.g., expiry-date edits for refunds; document field edits for KYC).
  - **False positive rate:** <= 0.5% for auto-deny paths; higher FPR may be acceptable for "route to review" paths (customer-configurable).
- **Reporting:** all performance claims must include the exact dataset slice definition, sample sizes, and confidence intervals.

### Reliability and Latency
- **Service uptime:** 99.9% monthly for the analysis API (excluding planned maintenance).
- **Latency:** p95 <= 1.5s per image for standard resolution inputs; p99 <= 3.0s.
- **Backpressure:** degrade gracefully under load (queue + rate-limit + partial responses) rather than timing out silently.

### Safety and Decision Guardrails
- **No auto-deny by default:** initial deployments default to "flag for review" unless customers explicitly opt into automated actions.
- **Human override:** investigators can override outcomes; overrides are logged and can be used (with approval) as training signals.
- **Policy alignment:** we do not prescribe customer policy outcomes; we provide risk evidence and recommended actions.

### Test and Review Discipline
- **Pre-merge requirements:** unit tests for new logic; regression tests for known manipulation patterns; golden-file tests for report outputs.
- **Release requirements:** slice-based evaluation, adversarial test set runs, and canary rollout with monitoring.

### Security Standards
- **Transport:** TLS everywhere.
- **Access:** least-privilege roles; mandatory audit logs for access to customer artifacts.
- **Isolation:** tenant isolation for data and derived features; no cross-tenant training unless explicitly contracted and privacy-reviewed.

## 5) Innovation Philosophy

### Pragmatic, Not Trend-Chasing
We adopt new model families and forensics techniques only when they measurably improve the outcomes customers care about (reduced fraud loss, fewer false denials, faster investigations). Novelty is not a feature.

### Continuous Red-Teaming
We maintain living adversarial suites: edited expiry dates, relabeled products, added defects (worms/rot), inpainted text, synthetic documents, and laundering strategies (resave, crop, screenshot). Every major release must demonstrate non-regression on these suites.

### Iterate with Customers, Protect Customers From Experiments
We co-design domain-specific checks with pilot customers, but we do not experiment on production decisions without explicit opt-in, feature flags, and rollback plans.

## 6) Ethical Considerations

### Minimize Harm From False Positives
False accusations erode trust and can harm end users. We design:
- conservative thresholds for punitive actions,
- clear escalation paths,
- and communication templates that avoid accusatory language.

### No Dark Patterns, No Misleading Claims
We will not market KaiDetect as "perfect" or "tamper-proof." We will not hide uncertainty. We will not use vanity metrics without operational context (base rates, cost curves).

### Privacy as a Requirement, Not a Constraint
We treat images and documents as sensitive. We provide:
- configurable retention,
- deletion and export,
- access logs,
- and controls for training usage.

### Fairness and Bias Awareness
We evaluate performance across relevant slices (capture device types, lighting conditions, regions, languages, and document templates) to reduce disparate error rates. When slice data is unavailable, we state the limitation and prioritize data collection ethically.

## 7) Community and Impact

### Raise the Cost of Fraud
Our work helps make scams less profitable, protecting businesses and honest customers. We aim to reduce unnecessary friction in refunds and claims while making targeted, evidence-backed interventions against manipulation.

### Responsible Knowledge Sharing
We may share high-level research insights that help the broader ecosystem (e.g., common laundering patterns) without publishing step-by-step attacker guides that would increase harm.

## Living Document

This ETHOS will evolve as attack techniques change and as we learn from deployments. What will not change is our commitment to measurable truth, customer trust, and privacy-aware detection.

- **Product:** KaiDetect
- **Version:** 1.0
- **Last Updated:** 2026-01-31
- **Next Review:** 2026-07-31

