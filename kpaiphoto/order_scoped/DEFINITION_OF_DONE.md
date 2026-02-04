# Definition Of Done

Use this as the “completion rubric” for each checklist item.

## Required (for most items)

- [ ] Spec or breakdown updated if behavior changed
- [ ] Tests added/updated (unit + integration where relevant)
- [ ] Determinism story: fixture(s) or golden contract tests added where applicable
- [ ] Metrics + logs: emits actionable telemetry (no sensitive payload leakage)
- [ ] Error behavior documented and stable
- [ ] Security posture reviewed (tenant isolation, authz, rate limiting where applicable)

## For User-Facing Exports/UI

- [ ] Accessibility: keyboard navigation + screen reader labels (when UI is in scope)
- [ ] Human-safe wording: no overclaiming; avoids accusatory phrasing
- [ ] Redaction/retention: exports comply with policy and are tenant-scoped

## For Versioned Artifacts (rules, models, signals, configs)

- [ ] Version string surfaces in outputs
- [ ] Compatibility rules defined (what changes require bump)
- [ ] Rollback path exists and is tested

