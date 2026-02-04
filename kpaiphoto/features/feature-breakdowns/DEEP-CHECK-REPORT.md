# Deep Check Report: Feature Specs → Feature Breakdowns

This report reviews each `features/*.md` spec against its corresponding breakdown folder in `features/feature-breakdowns/`.

## What we check

- Structure: `index.md`, `us-1..us-7.md`, `test-matrix.md`
- Accessibility: links in `index.md` resolve
- Test density: exactly 25 test cases per `us-*.md`

## adversarial-evaluation-and-regression-suite: Adversarial Evaluation and Regression Suite

- Priority: `High`
- Breakdown: `/Users/sri/Documents/Kreesalis/kaidetect/features/feature-breakdowns/adversarial-evaluation-and-regression-suite`
- Spec edge cases: 1
- Spec error scenarios: 1
- Edge-case titles (sample): Low sample slices
- Error-scenario titles (sample): Dataset access denied
- Issues: none detected

## ai-generated-and-edited-image-detection: AI-Generated and Edited Image Detection

- Priority: `High`
- Breakdown: `/Users/sri/Documents/Kreesalis/kaidetect/features/feature-breakdowns/ai-generated-and-edited-image-detection`
- Spec edge cases: 3
- Spec error scenarios: 2
- Edge-case titles (sample): Heavily recompressed / screenshot inputs; Legitimate synthetic content; AI-generated images postprocessed to look like phone photos
- Error-scenario titles (sample): Inference timeout; Model unavailable
- Issues: none detected

## analysis-api: Image Intake and Analysis API

- Priority: `Critical`
- Breakdown: `/Users/sri/Documents/Kreesalis/kaidetect/features/feature-breakdowns/analysis-api`
- Spec edge cases: 2
- Spec error scenarios: 2
- Edge-case titles (sample): Very small images; Image laundering
- Error-scenario titles (sample): Unsupported media type; URL fetch failure
- Issues: none detected

## analyst-review-console: Analyst Review Console (Triage + Case Linking)

- Priority: `Medium`
- Breakdown: `/Users/sri/Documents/Kreesalis/kaidetect/features/feature-breakdowns/analyst-review-console`
- Spec edge cases: 1
- Spec error scenarios: 1
- Edge-case titles (sample): No image retention
- Error-scenario titles (sample): Artifact fetch denied
- Issues: none detected

## customer-integrations-and-webhooks: Customer Integrations and Webhooks (Production Workflow Fit)

- Priority: `Medium`
- Breakdown: `/Users/sri/Documents/Kreesalis/kaidetect/features/feature-breakdowns/customer-integrations-and-webhooks`
- Spec edge cases: 0
- Spec error scenarios: 0
- Issues: none detected

## domain-specific-fraud-checks: Domain-Specific Fraud Checks (Quick Commerce + Documents)

- Priority: `High`
- Breakdown: `/Users/sri/Documents/Kreesalis/kaidetect/features/feature-breakdowns/domain-specific-fraud-checks`
- Spec edge cases: 2
- Spec error scenarios: 1
- Edge-case titles (sample): Wrong domain context; Occluded ROI
- Error-scenario titles (sample): OCR/model component failure
- Issues: none detected

## evidence-reporting-and-explainability: Evidence Reporting and Explainability

- Priority: `High`
- Breakdown: `/Users/sri/Documents/Kreesalis/kaidetect/features/feature-breakdowns/evidence-reporting-and-explainability`
- Spec edge cases: 2
- Spec error scenarios: 1
- Edge-case titles (sample): No artifacts available; Conflicting evidence
- Error-scenario titles (sample): Export generation failure
- Issues: none detected

## feedback-and-labeling: Feedback, Labeling, and Evaluation Loop

- Priority: `High`
- Breakdown: `/Users/sri/Documents/Kreesalis/kaidetect/features/feature-breakdowns/feedback-and-labeling`
- Spec edge cases: 2
- Spec error scenarios: 1
- Edge-case titles (sample): Conflicting feedback; Delayed ground truth
- Error-scenario titles (sample): Invalid reason code
- Issues: none detected

## forensics-rule-engine-and-rule-library: Forensics Rule Engine and Rule Library (Rules-First Baseline)

- Priority: `Critical`
- Breakdown: `/Users/sri/Documents/Kreesalis/kaidetect/features/feature-breakdowns/forensics-rule-engine-and-rule-library`
- Spec edge cases: 2
- Spec error scenarios: 1
- Edge-case titles (sample): Non-JPEG image; Heavily laundered image
- Error-scenario titles (sample): Rule bundle invalid
- Issues: none detected

## forensics-signal-extraction: Forensics Signal Extraction (Metadata + Pixel)

- Priority: `Critical`
- Breakdown: `/Users/sri/Documents/Kreesalis/kaidetect/features/feature-breakdowns/forensics-signal-extraction`
- Spec edge cases: 2
- Spec error scenarios: 2
- Edge-case titles (sample): PNG inputs without JPEG structure; Heavily compressed / low-res inputs
- Error-scenario titles (sample): Detector timeout; Image decode failure
- Issues: none detected

## manipulation-localization-and-ai-marking: Manipulation Localization and AI Marking (Exact Edited Region)

- Priority: `Critical`
- Breakdown: `/Users/sri/Documents/Kreesalis/kaidetect/features/feature-breakdowns/manipulation-localization-and-ai-marking`
- Spec edge cases: 3
- Spec error scenarios: 1
- Edge-case titles (sample): Fully AI-generated image; Tiny or blurry images; Glare / reflections / curved packaging
- Error-scenario titles (sample): Mask generation disabled by retention policy
- Issues: none detected

## model-training-calibration-and-serving: Model Training, Calibration, and Serving (Production ML Stack)

- Priority: `High`
- Breakdown: `/Users/sri/Documents/Kreesalis/kaidetect/features/feature-breakdowns/model-training-calibration-and-serving`
- Spec edge cases: 1
- Spec error scenarios: 1
- Edge-case titles (sample): Domain shift
- Error-scenario titles (sample): Inference unavailable
- Issues: none detected

## monitoring-drift-and-alerting: Monitoring, Drift Detection, and Alerting

- Priority: `High`
- Breakdown: `/Users/sri/Documents/Kreesalis/kaidetect/features/feature-breakdowns/monitoring-drift-and-alerting`
- Spec edge cases: 1
- Spec error scenarios: 1
- Edge-case titles (sample): Low volume tenants
- Error-scenario titles (sample): Telemetry pipeline outage
- Issues: none detected

## ocr-and-structured-field-consistency: OCR and Structured Field Consistency (Expiry Dates, Labels, Documents)

- Priority: `High`
- Breakdown: `/Users/sri/Documents/Kreesalis/kaidetect/features/feature-breakdowns/ocr-and-structured-field-consistency`
- Spec edge cases: 3
- Spec error scenarios: 1
- Edge-case titles (sample): Curved packaging; Low-res thumbnails; Multiple date-like strings
- Error-scenario titles (sample): OCR engine failure
- Issues: none detected

## policy-simulator-and-threshold-tuning: Policy Simulator and Threshold Tuning (Cost Curves, Guardrails)

- Priority: `Medium`
- Breakdown: `/Users/sri/Documents/Kreesalis/kaidetect/features/feature-breakdowns/policy-simulator-and-threshold-tuning`
- Spec edge cases: 0
- Spec error scenarios: 0
- Issues: none detected

## privacy-retention-and-audit-controls: Privacy, Retention, and Audit Controls

- Priority: `Critical`
- Breakdown: `/Users/sri/Documents/Kreesalis/kaidetect/features/feature-breakdowns/privacy-retention-and-audit-controls`
- Spec edge cases: 1
- Spec error scenarios: 1
- Edge-case titles (sample): Conflicting requirements
- Error-scenario titles (sample): Deletion failure
- Issues: none detected

## provenance-and-watermark-verification: Provenance and Watermark Verification (C2PA, Content Credentials, Watermarks)

- Priority: `Medium`
- Breakdown: `/Users/sri/Documents/Kreesalis/kaidetect/features/feature-breakdowns/provenance-and-watermark-verification`
- Spec edge cases: 3
- Spec error scenarios: 1
- Edge-case titles (sample): Platform stripping; Transcoding / resizing; Watermark present but not verifiable
- Error-scenario titles (sample): Malformed manifests
- Issues: none detected

## reason-code-taxonomy-and-explanation-library: Reason Code Taxonomy and Explanation Library (Human-Readable "Why")

- Priority: `High`
- Breakdown: `/Users/sri/Documents/Kreesalis/kaidetect/features/feature-breakdowns/reason-code-taxonomy-and-explanation-library`
- Spec edge cases: 2
- Spec error scenarios: 0
- Edge-case titles (sample): Multiple reasons same region; No localization
- Issues: none detected

## replay-attack-and-image-fingerprinting: Replay Attack Detection and Image Fingerprinting (Reused Proof)

- Priority: `Medium`
- Breakdown: `/Users/sri/Documents/Kreesalis/kaidetect/features/feature-breakdowns/replay-attack-and-image-fingerprinting`
- Spec edge cases: 2
- Spec error scenarios: 0
- Edge-case titles (sample): Attacker adds noise/watermark to evade; Collages
- Issues: none detected

## rule-library-v1: Rule Library v1 (Strict Schema + Reliability Classes)

- Priority: `Unknown`
- Breakdown: `/Users/sri/Documents/Kreesalis/kaidetect/features/feature-breakdowns/rule-library-v1`
- Spec edge cases: 0
- Spec error scenarios: 0
- Issues: none detected

## scoring-decisioning-and-routing: Scoring, Decisioning, and Routing

- Priority: `Critical`
- Breakdown: `/Users/sri/Documents/Kreesalis/kaidetect/features/feature-breakdowns/scoring-decisioning-and-routing`
- Spec edge cases: 2
- Spec error scenarios: 1
- Edge-case titles (sample): Conflicting signals; Missing inputs
- Error-scenario titles (sample): Invalid workflow configuration
- Issues: none detected

## security-abuse-and-adversary-model: Security, Abuse Prevention, and Adversary Model

- Priority: `High`
- Breakdown: `/Users/sri/Documents/Kreesalis/kaidetect/features/feature-breakdowns/security-abuse-and-adversary-model`
- Spec edge cases: 0
- Spec error scenarios: 0
- Issues: none detected

## signal-reliability-and-evidence-grading: Signal Reliability and Evidence Grading (No-Ambiguity Policy)

- Priority: `Unknown`
- Breakdown: `/Users/sri/Documents/Kreesalis/kaidetect/features/feature-breakdowns/signal-reliability-and-evidence-grading`
- Spec edge cases: 0
- Spec error scenarios: 0
- Issues: none detected

## validation-checklist: Validation Checklist (Spec + Output Lint Rules)

- Priority: `Unknown`
- Breakdown: `/Users/sri/Documents/Kreesalis/kaidetect/features/feature-breakdowns/validation-checklist`
- Spec edge cases: 0
- Spec error scenarios: 0
- Issues: none detected

---

## Totals

- features: 24
- missing_dir: 0
- missing_index: 0
- missing_test_matrix: 0
- broken_links: 0
- bad_test_counts: 0

