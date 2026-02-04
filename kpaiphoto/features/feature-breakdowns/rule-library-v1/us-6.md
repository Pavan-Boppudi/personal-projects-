# US-6: Versioning, compatibility rules, and regression checks for the rule catalog

**Feature**: Rule Library v1 (Strict Schema + Reliability Classes)
**Feature ID**: rule-library-v1
**Size**: M
**Phase**: V2
**Dependencies**: US-1

## Description

As an engineer and auditor, I want rule-library changes to be versioned with compatibility rules and regression checks so that decisions are reproducible and changes are intentional.

## Acceptance Criteria

- [ ] Additive changes follow a documented policy (allowed vs requires version bump).
- [ ] Removing a rule or changing semantics requires a version bump.
- [ ] Default thresholds are pinned per version.
- [ ] A regression suite fails if rule outputs change under pinned versions (fixture-driven).
- [ ] Version identifiers are surfaced downstream (e.g., `rule_library_version`).

## Technical Tasks

- [ ] Define versioning policy and compatibility rules for rule catalog changes. (S)
- [ ] Implement CI checks that detect rule removals/semantic changes. (M)
- [ ] Implement golden fixture snapshots for rule resolution + metadata. (M)
- [ ] Implement tooling to diff versions and summarize changes for release notes. (S)
- [ ] Add a “breaking-change detector” for schema/policy fields within a major version. (M)
- [ ] Add documentation that defines what constitutes a semantic change vs additive change. (S)

## Test Cases

### Happy Path

- **TC-001**: Additive new rule addition passes CI under allowed policy.
- **TC-002**: Rule removal triggers CI failure unless version bump present.
- **TC-003**: Default threshold change triggers CI failure unless version bump present.
- **TC-004**: Semantic change (policy field/explanation meaning) triggers CI failure unless version bump.
- **TC-005**: Golden fixture suite passes for known-good version.
- **TC-006**: `rule_library_version` is included wherever rule reasons are surfaced.

### Error Cases

- **TC-007**: Duplicate rule IDs across versions are rejected.
- **TC-008**: Missing version metadata fails CI.
- **TC-009**: Non-deterministic rule ordering in fixtures fails CI (stability check).
- **TC-010**: Attempted “silent edit” to a rule explanation is detected (policy-defined).
- **TC-011**: Breaking schema change is rejected within the same major version.
- **TC-012**: Tooling diff fails safe and provides actionable error output.
- **TC-013**: Partial fixture set is rejected (must cover minimum set).
- **TC-014**: Fixture hashes mismatch yields stable CI failure output.

### Edge Cases

- **TC-015**: Backporting a rule fix to a patch version follows policy (explicit).
- **TC-016**: Concurrent edits to the catalog are handled via code review + CI checks (no race conditions in tooling).
- **TC-017**: Very large catalog diffs remain readable via summarized diff report.
- **TC-018**: Renaming a rule is treated as remove+add and requires version bump.
- **TC-019**: Deprecations are documented and do not break downstream consumers unexpectedly.
- **TC-020**: Version tags are consistent across components (engine, scoring, reporting).

### Non-Functional

- **TC-021**: CI diff checks are fast enough for iteration.
- **TC-022**: Tooling produces deterministic diff output for stable PR reviews.
- **TC-023**: Regression suite integrates with adversarial evaluation harness when present.

### Security / Abuse

- **TC-024**: Only authorized actors can publish/activate a new rule library version (platform-level).
- **TC-025**: Audit logs exist for rule library version changes (platform-level).

## Implementation Notes

- Make “what changed in rules?” a first-class artifact for every release.

## Related Stories

- Blocks: None
- Blocked By: US-1
- Related: `features/adversarial-evaluation-and-regression-suite.md`
