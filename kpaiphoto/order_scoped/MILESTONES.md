# Milestones

These milestones are meant to be checked off in order. Each milestone should result in something demoable and testable.

## M0: Governance Locked

- [ ] Naming/versioning conventions finalized
- [ ] Error contract + taxonomy finalized
- [ ] “404 vs 403” cross-tenant semantics finalized
- [ ] Definition of Done agreed (see `DEFINITION_OF_DONE.md`)

## M1: End-to-End Baseline (Rules-First)

- [ ] `POST /v1/analyses` works (upload + URL)
- [ ] Async lifecycle works (queue + polling)
- [ ] Signal extraction produces deterministic `signal_schema_version`
- [ ] Rules engine runs on signals with `rule_library_version`
- [ ] Scoring returns `decision_version`, `evidence_grade`, and `recommended_action`

## M2: Explainability Baseline

- [ ] Reason codes and explanations are stable and human-safe
- [ ] Localization outputs are aligned and correctly bounded
- [ ] Evidence reporting export works (JSON; PDF optional)

## M3: Production Controls

- [ ] Retention modes and artifact controls enforced
- [ ] Audit logging and access controls enforced
- [ ] Monitoring/alerts exist for key failure modes
- [ ] Rollback plan works for configs/rules/models

## M4: Advanced Signals

- [ ] Replay detection available (if enabled)
- [ ] Provenance verification available (if enabled)

## M5: ML Add-ons

- [ ] AI-generated / AI-edited classification integrated safely (timeouts/fallbacks)
- [ ] Training/calibration/serving pipeline has evaluation gates

