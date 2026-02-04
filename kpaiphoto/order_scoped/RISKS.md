# Risks (Living Document)

Add items here as you discover them; don’t hide risk in PR comments.

## Technical Risks

- Determinism drift: floating point and library/version changes cause flaky results → mitigate with fixtures + rounding/serialization rules.
- False positive spikes from rule changes → mitigate with corroboration constraints + canary rollout + regression suite.
- SSRF/URL ingestion abuse → mitigate with strict allowlists, anti-rebinding, max bytes/timeouts.
- Artifact retention misconfigurations → mitigate with explicit retention tests + redaction checks.

## Product/Safety Risks

- Overconfident language in explainability causes user harm → mitigate with wording review + class constraints + gate behavior.
- Treating absence of provenance as suspicious → mitigate with explicit “absence is neutral” invariants and tests.

## Operational Risks

- Missing rollbacks: versioned artifacts deploy without rollback plan → mitigate with milestone gate M3.
- High-cardinality metrics: tags explode → mitigate with bounded cardinality strategy and sampling.

