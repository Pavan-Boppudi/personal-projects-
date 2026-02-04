# Product Requirements Document: KaiDetect (Image Forensics for Fraud Prevention)

## 1. Vision & Goals

### Problem Statement
Image-based proof is a core input for refunds, returns, warranty claims, food quality complaints, and document verification. Fraud actors can now cheaply:
- edit images manually (Photoshop-style),
- use AI to inpaint/outpaint and change key fields (e.g., expiry date, batch number),
- generate fully synthetic "proof" images,
- and launder artifacts via resave/crop/screenshot/print-and-recapture so metadata is unreliable.

This creates material losses for businesses (refund abuse, chargebacks, compliance risk) and harms customer experience (more friction and false denials) because human review does not scale and naive checks are brittle.

### Vision
KaiDetect becomes the default "trust layer" for image evidence: a fast, privacy-aware image forensics system that identifies tampering and AI generation, produces actionable evidence for investigators, and integrates cleanly into refund/claims and verification workflows.

### Goals
1. Reduce fraud loss from image-based manipulation for pilot customers by >= 30% within 90 days of deployment (measured vs. baseline).
2. Provide production-grade image analysis with p95 latency <= 1.5s per image and 99.9% monthly uptime.
3. Achieve deployment-ready decision quality for "tampered" flags in supported domains:
   - target >= 99% **precision** on in-domain test sets at customer-selected thresholds for high-impact actions, and
   - target >= 99% **accuracy** on defined, representative evaluation sets (reported alongside precision/recall and base rates).
4. Cut investigator time-to-triage by >= 50% by providing a clear risk score, evidence highlights, and recommended next actions.
5. Provide auditable, reproducible decisions (versioned models, stable outputs, and traceable decision records).
6. Provide **exact edited-region localization** when tampering is present (pixel mask and/or bounding boxes) and **clear “fully AI-generated” detection** when the entire image is synthetic, with calibrated probabilities and probable explanations.
7. Provide **no-ambiguity outputs** by separating hard facts from probabilistic inferences, and including an explicit evidence grade (A/B/C/D/E) in every result.

### Success Criteria
KaiDetect is successful when:
- customers trust it enough to use it in production flows (at minimum for "route to review" decisions),
- fraud loss decreases measurably without unacceptable increases in false denials,
- analysts report evidence is actionable (not just a "black box score"),
- and the product operates reliably at real customer volumes.

---

## 2. Target Users & Personas

### Primary User Personas

#### Persona 1: Fraud Operations Analyst (Quick Commerce / Food Delivery)
- **Background**: Investigates refund requests and quality complaints (expired products, rotten items, missing items), often at high volume.
- **Needs**: Fast triage, consistent decisions, clear evidence, and easy escalation paths.
- **Pain Points**: Manual review fatigue, inconsistent outcomes between reviewers, adversarial customers, limited time per case.
- **Goals**: Reduce fraud, keep genuine customers happy, and maintain policy compliance.

#### Persona 2: Risk/Fraud Manager
- **Background**: Owns refund policy outcomes and fraud loss; reports to leadership.
- **Needs**: Configurable thresholds, analytics, monitoring, audit trails, and assurance against regressions.
- **Pain Points**: Changing attack patterns, unclear ROI from tooling, operational noise from false positives.
- **Goals**: Lower loss with controlled customer experience impact; demonstrate measurable improvements.

#### Persona 3: Compliance / Investigations Analyst (Banking / KYC / Document Fraud)
- **Background**: Reviews documents and supporting images (IDs, statements, proofs) for authenticity and alteration.
- **Needs**: Evidence artifacts, reproducibility, and defensible audit logs.
- **Pain Points**: Sophisticated document edits and synthetic documents; strict process requirements.
- **Goals**: Detect manipulation early; support compliance investigations with clear records.

### Secondary Users
- **Customer Support Agents**: Need a simple "what to do next" recommendation and safe language for customer communication.
- **Engineering / Platform Teams**: Integrate KaiDetect via API/webhooks; need stability, observability, and clear failure modes.

---

## 3. Use Cases & User Journeys

### Primary Use Cases

#### Use Case 1: Edited Expiry Date for Refund Abuse
**Actor**: Fraud Operations Analyst
**Goal**: Determine whether a submitted product photo has had its expiry date altered.
**Steps**:
1. Customer submits photo evidence as part of a refund request.
2. System sends the image to KaiDetect for analysis.
3. KaiDetect returns a tampering risk score, classification, and evidence report.
4. Analyst reviews the evidence and takes an action: approve, request more proof, escalate, or deny according to policy.

#### Use Case 2: AI-Edited Food Defect (Worms/Rot) to Trigger Refund
**Actor**: Fraud Operations Analyst
**Goal**: Identify whether apparent defects were added via AI editing or manual manipulation.
**Steps**:
1. Customer submits photo showing alleged defect (worms/rot).
2. KaiDetect analyzes for AI-generation/inpainting and localized manipulation.
3. KaiDetect highlights suspicious regions and provides a confidence-calibrated score.
4. Analyst action is guided by risk level and evidence strength.

#### Use Case 3: Fully AI-Generated "Proof" Image
**Actor**: Fraud Operations Analyst or Risk Manager
**Goal**: Detect fully synthetic images used as fabricated proof.
**Steps**:
1. Image is submitted through a customer-facing workflow.
2. KaiDetect returns "likely AI-generated" with confidence and supporting evidence where possible.
3. Workflow routes to additional verification (additional photo request, alternative proof, or review).

#### Use Case 4: Edited Document Field (Bank/KYC)
**Actor**: Compliance / Investigations Analyst
**Goal**: Identify whether key fields in a document image (dates, amounts, identity fields) were altered.
**Steps**:
1. A document image enters a verification workflow.
2. KaiDetect analyzes the image and produces an evidence-backed report.
3. Analyst records decision with audit logs for compliance traceability.

#### Use Case 5: Label / Batch / Price Tag Tampering (Quick Commerce)
**Actor**: Fraud Operations Analyst
**Goal**: Detect edits to batch numbers, printed label text, or price tags used to justify refunds/returns.
**Steps**:
1. Customer submits a product photo showing label details.
2. KaiDetect runs ROI-aware forensics checks on label regions.
3. KaiDetect returns risk + evidence highlights and recommends "request more proof" when label is occluded or low quality.
4. Analyst routes the case according to policy.

#### Use Case 6: Replay Attack (Reused Image Across Claims)
**Actor**: Risk/Fraud Manager
**Goal**: Identify reused images submitted across multiple claims (potential organized fraud).
**Steps**:
1. Customer submits an image as proof.
2. KaiDetect computes a fingerprint (e.g., perceptual hash) and compares against prior submissions (tenant-scoped, policy-controlled).
3. If a match is found, the case is flagged with linkage evidence (prior case IDs if available).

### Edge Cases & Exceptions
- Image is re-encoded many times (WhatsApp/Telegram compression, screenshotting) and forensic signals are weakened.
- Photo-of-photo laundering (screen capture or print-and-recapture) introduces new artifacts that can look like tampering.
- Very low resolution or heavily blurred images (insufficient pixels for robust analysis).
- Non-standard image types (HEIC) or corrupted files.
- Legitimate edits (e.g., redaction, cropping) that should not be treated as fraud.
- Domain shift (new packaging, new labels, new document templates, new camera devices).
- Glare, reflections, and curved packaging that distort text regions.
- Collages (multiple photos combined) submitted as "proof" for a single claim.

---

## 4. Features & Capabilities

### Core Features (MVP)

### Product Approach (Rules-First, Then ML)
KaiDetect will start with a **rules-first forensic baseline**: a large library of deterministic checks derived from pixel-level forensics (compression, noise, cloning, edges, color/illumination, resampling, laundering). These rules are:
- fast and explainable (good for trust and audit),
- resilient when metadata is missing/unreliable,
- and a strong foundation for adding ML later as an additional signal (not a replacement).

ML-based AI-generation/AI-edit detection is a **Phase 2** capability: valuable, but not required to ship the first production version that catches the majority of common fraud patterns (expiry-date edits, label edits, copy-paste, and laundering).

### Output Contract (Explainable + Probabilistic)
Every analysis result must be explainable and must include:
- **Probabilities** (calibrated): e.g., `P(tampered)`, `P(ai_generated)`, `P(ai_edited)`, `P(clean)`.
- **Localization** when applicable:
  - `tamper_mask` (pixel-level mask or compressed RLE) and/or
  - `suspect_regions` (bounding boxes) with confidence per region.
- **Reason codes + plain language**:
  - stable reason codes (rules and/or model drivers),
  - short explanations, and
  - **probable alternative explanations** (glare, heavy compression, screenshot laundering) when uncertainty is high.

#### Feature 1: Image Intake and Analysis API
- **Description**: Accept images from customer workflows and return a consistent, versioned analysis result.
- **User Value**: Enables integration into refund/claims/KYC flows at scale.
- **Key Capabilities**:
  - Upload or reference an image for analysis
  - Return a structured decision payload (risk score + classification)
  - Stable error codes and remediation hints for failures

#### Feature 2: Forensics Rule Engine + Rule Library (Pixel-First)
- **Description**: Run a large set of deterministic forensic rules that detect localized tampering (expiry dates, labels, copy-move, splicing) and laundering (screenshot, recapture), using pixel-level evidence and treating metadata as weak/optional.
- **User Value**: Flags tampered evidence even when metadata is missing or untrustworthy.
- **Key Capabilities**:
  - A rule library (dozens+) grouped by independent evidence categories (compression, noise, clone, edges, color, resampling, laundering)
  - Per-rule reason codes, strengths, and (when possible) suspect regions/ROIs
  - Rule toggles and threshold presets per workflow and tenant
  - Explicit "insufficient evidence" outcomes when input quality is too low

#### Feature 3: Signal Extraction and Normalization
- **Description**: Normalize inputs and compute reusable forensic signals (e.g., noise residuals, compression indicators, resampling hints) that power rules and evidence reporting.
- **User Value**: Improves robustness across messy real-world uploads (WhatsApp compression, screenshots, crops) and speeds up analysis.
- **Key Capabilities**:
  - Format decoding and normalization (color space, resizing rules)
  - Input quality and laundering indicators (used for confidence/caveats)
  - A versioned signal schema feeding scoring and evidence

#### Feature 4: Manipulation Localization and AI Marking (Exact Region)
- **Description**: When tampering is likely, return the exact edited section as a mask/heatmap/regions. When the image is fully synthetic, return a global AI-generation probability with explainability drivers.
- **User Value**: Makes decisions defensible and actionable (analysts can see *where* the edit is and request the right follow-up proof).
- **Key Capabilities**:
  - Tamper heatmaps/masks + suspect-region boxes with per-region confidence
  - Explainable “why” tied to regions (compression/noise/edges/color/resampling)
  - Safe fallback to `insufficient_evidence` when localization would be unreliable

#### Feature 5: Evidence Report for Human Review
- **Description**: Provide an analyst-friendly report that explains what is suspicious and why.
- **User Value**: Improves trust and reduces time-to-decision.
- **Key Capabilities**:
  - Highlight suspicious regions (e.g., bounding boxes / heatmaps)
  - Enumerate key signals that drove the decision
  - Provide recommended next actions and "what to request next"

#### Feature 6: Policy-Safe Decisioning and Routing
- **Description**: Convert analysis into safe operational outcomes (route to review, request more proof, allow, etc.) without hardcoding customer policy.
- **User Value**: Reduces harm from false positives and supports different business tolerances.
- **Key Capabilities**:
  - Configurable thresholds per workflow (refund, warranty, KYC)
  - Support "flag only" mode and controlled automation modes
  - Audit log of thresholds and decisions used

#### Feature 7: Domain Packs (Quick Commerce + Documents)
- **Description**: Domain-aware checks and evidence templates for the fraud patterns that matter most (expiry-date edits, label edits, defect insertion, document field edits).
- **User Value**: Higher accuracy on high-impact cases and more actionable reports.
- **Key Capabilities**:
  - Workflow-specific rule presets and ROI-aware checks
  - Clear next-step recommendations (e.g., request a new expiry-date photo)

#### Feature 8: Feedback Loop (Overrides and Labeling)
- **Description**: Capture outcomes (analyst decisions, confirmed fraud) to improve future performance.
- **User Value**: Adapts to evolving attacks and customer domains.
- **Key Capabilities**:
  - Analyst overrides with reason codes
  - Optional labeling UI / export for training
  - Model/version performance tracking over time

#### Feature 9: Monitoring, Drift, and Alerting
- **Description**: Monitor system health and detect drift in inputs, signals, and outcomes so accuracy does not silently degrade.
- **User Value**: Prevents regressions and supports reliable production operations.
- **Key Capabilities**:
  - SLO dashboards (latency, errors), detector timeout monitoring
  - Drift indicators by workflow and model/rule versions

#### Feature 10: Adversarial Evaluation and Regression Suite (Internal)
- **Description**: A benchmark + regression harness that tests new rule versions and (later) model versions against real-world manipulations and laundering tactics before shipping.
- **User Value**: Protects customers from regressions and supports defensible performance claims.
- **Key Capabilities**:
  - Slice-based evaluation (expiry edits, defect insertion, document edits)
  - Non-regression gates for rule library changes and threshold updates

#### Feature 11: Privacy, Retention, and Audit Controls
- **Description**: Controls for retention, access, and tenant isolation for sensitive customer artifacts.
- **User Value**: Enables regulated workflows and enterprise adoption.
- **Key Capabilities**:
  - Configurable retention windows and deletion
  - Tenant-scoped access logs and audit exports
  - Controls around training use of customer data

#### Feature 12: OCR and Structured Field Consistency (Dates, Amounts, Labels)
- **Description**: Extract text fields (expiry dates, batch numbers, amounts) and validate plausibility and consistency to enable stronger ROI targeting and explanations.
- **User Value**: Improves detection of "digit edits" and reduces time-to-decision with structured evidence.
- **Key Capabilities**:
  - ROI discovery for fields + OCR with confidence
  - Field validation (format/range) and optional domain constraints
  - Tie extracted fields to localization and reports

#### Feature 13: Replay Attack Detection (Reused Images Across Claims)
- **Description**: Detect reused proof images (exact and near-duplicate) via perceptual fingerprints and similarity search (tenant-scoped).
- **User Value**: Catches organized fraud even without image editing.
- **Key Capabilities**:
  - Robust fingerprinting resilient to crop/resize/recompress
  - Match evidence (prior analysis IDs, match score)

#### Feature 14: Reason Code Taxonomy + Explanation Library
- **Description**: A stable dictionary of reason codes and plain-language explanations (with probable alternatives and recommended next steps).
- **User Value**: Consistent trust, auditability, and analyst training.
- **Key Capabilities**:
  - Canonical reason code categories and templates
  - Workflow-specific phrasing and safe language

#### Feature 15: Provenance and Watermark Verification (Optional Positive Signal)
- **Description**: Verify cryptographic provenance/watermarks when present (e.g., Content Credentials) as a strong positive integrity signal.
- **User Value**: Higher confidence decisions when provenance exists; no penalty when absent.
- **Key Capabilities**:
  - Manifest extraction and verification (when available)
  - Explainable provenance outcomes and caveats

#### Feature 16: AI-Generated and AI-Edited Image Detection (ML + Explainability)
- **Description**: Detect fully AI-generated images and AI-edited regions, producing calibrated probabilities and explainability artifacts that integrate with localization and evidence reporting.
- **User Value**: Catches fully synthetic "proof" and AI inpainting edits that can evade classic forensics, while still surfacing understandable evidence.
- **Key Capabilities**:
  - `P(ai_generated)` and `P(ai_edited)` with calibration
  - Heatmap/saliency or region highlights to support reviewer trust
  - Safe fallbacks when laundering reduces confidence

#### Feature 17: Customer Integrations and Webhooks
- **Description**: Webhooks, idempotency, and batch ingestion to make integrations reliable in production refund/claims flows.
- **User Value**: Faster integrations and fewer operational failures.
- **Key Capabilities**:
  - Signed webhooks for async results
  - Idempotency keys and safe retries
  - Optional batch ingestion for backfills/shadow mode

#### Feature 18: Policy Simulator and Threshold Tuning
- **Description**: Tools/reports for threshold selection using calibrated probabilities, cost curves, and guardrails for automation.
- **User Value**: Lets customers operationalize "99% precision at action threshold" safely.
- **Key Capabilities**:
  - Workflow-specific PR/ROC curves and expected flag rates
  - Guardrails for auto-actions (corroboration + minimum precision)

#### Feature 19: Security, Abuse Prevention, and Adversary Model
- **Description**: Harden KaiDetect against malicious inputs, SSRF, overload, poisoning, and adversarial evasion tactics.
- **User Value**: Protects uptime, correctness, and trust under attacker pressure.
- **Key Capabilities**:
  - Strict input parsing and decompression-bomb protection
  - SSRF protections for URL ingestion
  - Rate limiting, abuse monitoring, and poisoning safeguards

### Future Features (Post-MVP)
1. **Video and burst-photo analysis**: expand beyond single images for stronger evidence and anti-laundering resilience.
2. **Graph-based fraud pattern linking**: go beyond image replay to link cases by clusters (same background, same products, repeated templates) under tenant policy.
3. **Automated ROI detection for key fields**: stronger region finding for expiry dates and document fields.
4. **On-prem / VPC deployment**: support customers with strict data residency and compliance needs.

### Out of Scope
- Identity verification (face matching, liveness) as a standalone product.
- Deciding customer policy outcomes (KaiDetect provides risk + evidence; customers decide policy).
- Detecting non-image fraud signals (payment fraud, account takeover) except as integrations.
- Generating or modifying user content (no image editing tools).

---

## 5. User Experience Principles

### Design Principles
1. **Triage first, evidence next**: show a simple result quickly, then deep diagnostics on demand.
2. **Confidence is a feature**: present calibrated confidence and uncertainty; never oversell.
3. **Actionable outcomes**: every result includes a recommended operational next step.
4. **Auditability by default**: all decisions are traceable to a model/version and configuration snapshot.

### Key Interactions
- An analyst views a claim and sees: risk level, suspected tampering type, evidence highlights, and recommended next actions.
- A fraud manager configures thresholds per workflow and monitors performance over time.
- A compliance analyst exports an audit-ready report for an investigation case.

---

## 6. Success Metrics & KPIs

### Key Performance Indicators

#### Acquisition Metrics
- Pilot customers onboarded: >= 3 within initial rollout period
- Time to first successful integration: <= 14 days from kickoff

#### Engagement Metrics
- Images analyzed per day per customer: increasing trend post-launch
- Analyst usage of evidence view: >= 60% of flagged cases

#### Retention Metrics
- Customer retention through pilot-to-paid conversion: >= 70%
- Weekly active analyst users (per customer): stable or growing after initial adoption

#### Business Impact
- Fraud loss reduction attributable to image-based manipulation: >= 30% (pilot target; domain-dependent)
- False-denial rate impact: no statistically significant increase beyond agreed tolerance (customer-specific)
- Manual review time per case: >= 50% reduction for flagged cases (target)
- Precision at action threshold (per workflow): >= 99% for any automated punitive action; higher recall goals apply to "route to review" paths.
- Insufficient evidence rate: tracked and minimized over time without increasing false positives (target set per workflow).
- Flag rate stability: monitor week-over-week shifts; spikes trigger drift investigation.

### Measurement Plan
- Baseline current fraud loss and review time before rollout.
- Run KaiDetect in "shadow mode" (no automated action) for an initial calibration window.
- Compare outcomes pre/post threshold changes; report slice-based performance and drift indicators weekly during pilot.
- Gate releases (rule library updates, model updates, threshold changes) on regression suite runs, including laundering and localization metrics.
- Use a policy simulator (cost curves + expected flag rates) before enabling any automated punitive actions.

---

## 7. Assumptions & Constraints

### Assumptions
1. Customers can provide a representative sample of historical images with outcomes for evaluation (with legal approval).
2. Customers can tolerate an initial phase of "flag for review" while thresholds are calibrated.
3. Attack patterns will evolve; continuous improvement and monitoring are required for sustained performance.

### Constraints
1. Metadata may be missing, stripped, or forged; the product cannot rely solely on metadata signals.
2. Different platforms compress and transform images (messaging apps, screenshots), reducing forensic signal strength.
3. Some images will be too low-quality to support high-confidence conclusions; the system must surface "insufficient evidence" states.

### Dependencies
1. Customer integration into refund/claims/KYC workflows (API and data pipeline work).
2. Legal/privacy review for data retention and training usage.
3. Operational ownership for model monitoring and incident response.

---

## 8. Launch & Rollout

### Launch Strategy
- Start with 2-3 design partners in quick commerce / food delivery, where the fraud pattern is acute and feedback cycles are fast.
- Run an initial shadow-mode period, then staged enablement of routing decisions.
- Expand to document fraud workflows after establishing strong auditability and privacy controls.

### Rollout Plan
- **Phase 1 (Pilot / Shadow Mode)**: integrate API, return scores + evidence, no automated outcomes (2-4 weeks).
- **Phase 2 (Controlled Actions)**: enable routing and "request more proof" actions behind feature flags (4-8 weeks).
- **Phase 3 (Scale + Expansion)**: add domain packs and broaden workflows; consider automation for low-risk/high-confidence cases (ongoing).

### Go-to-Market Considerations
- Position as a fraud-loss and review-cost reduction tool with defensible evidence and privacy controls.
- Provide domain-specific messaging (quick commerce refunds vs. bank document fraud) without over-claiming generalization.

---

## 9. Open Questions & Decisions Needed

1. **Deployment model**: hosted SaaS vs. customer VPC/on-prem requirements for target customers?
2. **Data retention defaults**: what is the default retention window per domain, and how do customers configure it?
3. **Training usage**: can anonymized/derived signals be used for global improvement, or strictly per-tenant?
4. **Automation scope**: which actions (if any) are acceptable to automate, and under what precision requirements?
5. **Evidence format**: what evidence artifacts are most useful to customers (heatmaps, region boxes, textual explanations, downloadable PDF)?
6. **Ground truth**: how will "confirmed fraud" vs. "legitimate claim" be labeled reliably for ongoing evaluation?

---

## Document Information

- **Version**: 1.0
- **Last Updated**: 2026-01-31
- **Owner**: KaiDetect Product
- **Status**: Draft
- **Stakeholders**: Product, Engineering, Fraud Ops, Compliance, Legal/Privacy, Customer Support

---

## 10. Glossary (Non-Technical)

- **Pixel**: the smallest unit in an image grid. A photo is a width-by-height grid of pixels.
- **Channel**: one component of a pixel (e.g., R/G/B). Most photos store 3 channels per pixel.
- **JPEG**: a common lossy image format that compresses images in 8x8 blocks; repeated saves can create artifacts.
- **PNG**: a common lossless format often used for screenshots; screenshot laundering is a frequent fraud tactic.
- **Noise (sensor noise)**: natural grain from camera sensors; edits often disrupt noise consistency.
- **Laundering**: transforming an image (resave/crop/screenshot/recapture) to reduce forensic evidence and hide edits.
- **Insufficient evidence**: a safe outcome when the image quality/laundering prevents reliable conclusions.
- **OCR**: extracting text from an image (used for expiry dates, amounts).
- **Mask/heatmap**: a map that marks where an image is likely edited.
- **Replay attack**: reusing the same (or near-identical) proof image across claims.
- **Provenance**: cryptographic/verified origin or edit history metadata (when present); absence is common and not suspicious.

For a deeper explanation of pixel-level techniques and a starter rules library, see `photo_forensics.md`.
For no-ambiguity language and which signals are hard facts vs probabilistic, see `features/signal-reliability-and-evidence-grading.md`.
