# Ordered TODOs (Project-Wide)

This folder is an execution-ordered checklist across the whole repo. Items reference the feature specs in `features/` and the breakdowns in `features/feature-breakdowns/`.

## How To Use This Folder

- Each checkbox should link to a PR/issue (or include an ID) when you start it.
- Prefer “done = shipped + monitored”: add tests, metrics, and docs as part of completing an item.
- Keep the checklist stable; create a new revision file if you want to reorder major phases.

## Companion Docs

- [Milestones](MILESTONES.md)
- [Definition Of Done](DEFINITION_OF_DONE.md)
- [Risks](RISKS.md)

## 0) Repo Hygiene (keep unblocked)

- [ ] Pick canonical naming/versioning conventions (`config_version`, `decision_version`, `rule_library_version`, `signal_schema_version`)
- [ ] Define resource identity rules (IDs, idempotency keys, “404 vs 403” cross-tenant semantics)
- [ ] Decide persistence boundaries (what is stored vs computed, and where)
- [ ] Decide canonical error format + error code taxonomy (and make it a contract)
- [ ] Decide environment + deployment targets (local dev, staging, prod) and CI gates (fixtures/regressions)

## 1) Hard Constraints First (security/privacy/audit)

- [ ] Implement retention modes and artifact storage controls (`features/privacy-retention-and-audit-controls.md`, `features/feature-breakdowns/privacy-retention-and-audit-controls/`)
- [ ] Implement tenant isolation + auth + rate limits (`features/security-abuse-and-adversary-model.md`, `features/feature-breakdowns/security-abuse-and-adversary-model/`)
- [ ] Define audit logging requirements and immutable log approach (same refs as above)
- [ ] Add redaction rules for logs/exports and verify “no sensitive leak” tests (same refs as above)

## 2) Intake + Lifecycle Backbone

- [ ] Implement analysis request intake (upload + URL ingestion) (`features/analysis-api.md`, `features/feature-breakdowns/analysis-api/`)
- [ ] Implement async lifecycle (queue/workers + polling + idempotency) (same refs)
- [ ] Implement stable error taxonomy + mapping layer for all endpoints (same refs)
- [ ] Publish API contract (OpenAPI or equivalent) + example payloads and error docs (same refs)

## 3) Signal Layer (detectors + schema)

- [ ] Implement signal schema + versioning (`features/forensics-signal-extraction.md`, `features/feature-breakdowns/forensics-signal-extraction/`)
- [ ] Implement detector preconditions + time budgets + partial completion semantics (same refs)
- [ ] Implement evidence maps/artifacts with alignment metadata (same refs)
- [ ] Build a transformation fixture suite (resave/resize/crop/screenshot) and determinism CI gate (same refs)

## 4) Rule Catalog + Deterministic Rules Baseline

- [ ] Lock v1 rule schema + reliability classes (`features/rule-library-v1.md`, `features/feature-breakdowns/rule-library-v1/`)
- [ ] Implement rule bundle validation + versioning + regression fixtures (same refs)
- [ ] Implement rules engine runtime evaluation + coverage reporting (`features/forensics-rule-engine-and-rule-library.md`, `features/feature-breakdowns/forensics-rule-engine-and-rule-library/`)
- [ ] Implement corroboration constraints and “no single-signal convictions” enforcement (same refs)
- [ ] Add “rule change report” tooling for releases (what changed, why, expected impact) (same refs)

## 5) Scoring + Decisioning + Routing

- [ ] Implement fusion/scoring contract (inputs: signals, rules, optional models) (`features/scoring-decisioning-and-routing.md`, `features/feature-breakdowns/scoring-decisioning-and-routing/`)
- [ ] Implement evidence grading + “insufficient evidence” handling (`features/signal-reliability-and-evidence-grading.md`, `features/feature-breakdowns/signal-reliability-and-evidence-grading/`)
- [ ] Implement configurable thresholds per workflow with `config_version` and rollback support (same refs)
- [ ] Define SLOs (p95 latency, timeout budgets) and make them alertable (same refs)

## 6) Localization + Explainability Outputs

- [ ] Implement manipulation localization outputs (masks/heatmaps/regions) (`features/manipulation-localization-and-ai-marking.md`, `features/feature-breakdowns/manipulation-localization-and-ai-marking/`)
- [ ] Implement reason code taxonomy + explanation library (`features/reason-code-taxonomy-and-explanation-library.md`, `features/feature-breakdowns/reason-code-taxonomy-and-explanation-library/`)
- [ ] Implement evidence reporting/export surfaces (`features/evidence-reporting-and-explainability.md`, `features/feature-breakdowns/evidence-reporting-and-explainability/`)
- [ ] Add “human-safe wording” checks for explanations (no overclaiming; avoid accusatory phrasing) (same refs)

## 7) Anti-Abuse Signals (high-value, phase as needed)

- [ ] Implement replay detection / fingerprinting (`features/replay-attack-and-image-fingerprinting.md`, `features/feature-breakdowns/replay-attack-and-image-fingerprinting/`)
- [ ] Implement provenance/watermark verification (`features/provenance-and-watermark-verification.md`, `features/feature-breakdowns/provenance-and-watermark-verification/`)

## 8) ML Add-ons (phase after rules baseline)

- [ ] Implement AI-generated/edited detection module (`features/ai-generated-and-edited-image-detection.md`, `features/feature-breakdowns/ai-generated-and-edited-image-detection/`)
- [ ] Implement model training/calibration/serving pipeline (`features/model-training-calibration-and-serving.md`, `features/feature-breakdowns/model-training-calibration-and-serving/`)
- [ ] Add model rollouts with safe fallback modes and versioned evaluation gates (same refs)

## 9) Integrations + Operations

- [ ] Implement customer integrations and webhooks (`features/customer-integrations-and-webhooks.md`, `features/feature-breakdowns/customer-integrations-and-webhooks/`)
- [ ] Implement monitoring/drift/alerting (`features/monitoring-drift-and-alerting.md`, `features/feature-breakdowns/monitoring-drift-and-alerting/`)
- [ ] Implement adversarial evaluation + regression suite (CI gate) (`features/adversarial-evaluation-and-regression-suite.md`, `features/feature-breakdowns/adversarial-evaluation-and-regression-suite/`)
- [ ] Build runbooks: incident response, rollbacks by version, and “why did this decision happen?” workflows (same refs)

## 10) Human-in-the-Loop (optional / customer-driven)

- [ ] Implement feedback + labeling loop (`features/feedback-and-labeling.md`, `features/feature-breakdowns/feedback-and-labeling/`)
- [ ] Implement analyst review console (`features/analyst-review-console.md`, `features/feature-breakdowns/analyst-review-console/`)

## 11) Domain Packs (as customers demand)

- [ ] Implement domain-specific fraud checks (`features/domain-specific-fraud-checks.md`, `features/feature-breakdowns/domain-specific-fraud-checks/`)
- [ ] Implement OCR + structured field consistency (`features/ocr-and-structured-field-consistency.md`, `features/feature-breakdowns/ocr-and-structured-field-consistency/`)
- [ ] Implement policy simulator + threshold tuning UX (`features/policy-simulator-and-threshold-tuning.md`, `features/feature-breakdowns/policy-simulator-and-threshold-tuning/`)

## 12) Release Gates

- [ ] Pass `features/feature-breakdowns/DEEP-CHECK-REPORT.md`
- [ ] Pass `features/feature-breakdowns/STORY-QA-REPORT.md`
- [ ] Pass `features/feature-breakdowns/STORY-QA-REPORT.md` with “Issues: None”
- [ ] Ensure every feature’s `test-matrix.md` has a fixture plan (what images/data are needed)
- [ ] Ensure every user-facing export has redaction/retention compliance checks
- [ ] Ensure upgrade/rollback story exists for every versioned artifact (rules, signals, models, configs)
