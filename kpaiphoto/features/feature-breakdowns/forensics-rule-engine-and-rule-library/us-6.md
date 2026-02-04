# US-6: Distribute rule bundles safely (signing, rollback, audit)

**Feature**: Forensics Rule Engine and Rule Library (Rules-First Baseline)
**Feature ID**: forensics-rule-engine-and-rule-library
**Size**: M
**Phase**: V2
**Dependencies**: US-2

## Description

As a security/compliance stakeholder, I want the rule library to be distributed as signed, versioned bundles with rollback and audit controls so that rule changes are integrity-protected and investigations can reproduce exact decision logic.

## Acceptance Criteria

- [ ] Rule bundles are signed (or integrity-checked) and verified before activation.
- [ ] Activation of a new bundle version is authorized and audit logged.
- [ ] Rollback to last known good version is supported and fast.
- [ ] Canarying new bundle versions is supported (subset of tenants/workflows).
- [ ] Invalid bundle/signature mismatch causes safe failure or last-known-good fallback (policy-driven).

## Technical Tasks

- [ ] Define bundle signing and trust model (keys, rotation, verification). (M)
- [ ] Implement bundle verification and activation pipeline (atomic switch). (M)
- [ ] Implement rollback mechanism and “last known good” tracking. (S)
- [ ] Implement canary controls and rollout state tracking. (M)
- [ ] Implement audit logging for publish/activate/rollback actions. (S)
- [ ] Add tests for signature mismatch, rollback, and atomic activation. (M)

## Test Cases

For deeper coverage, see `test-matrix.md` (sections G and I).

### Happy Path

- **TC-001**: Signed bundle verifies and becomes active for evaluation.
- **TC-002**: Activation is audit logged with actor, timestamp, and version.
- **TC-003**: Canary rollout applies only to intended subset (tenant/workflow).
- **TC-004**: Rollback restores previous version deterministically.
- **TC-005**: Active `rule_library_version` is present in outputs and matches deployed bundle.
- **TC-006**: Bundle registry supports retrieving prior versions for investigation.

### Error Cases

- **TC-007**: Signature mismatch prevents activation and triggers safe fallback.
- **TC-008**: Missing bundle artifact prevents activation; last known good stays active.
- **TC-009**: Bundle verification outage yields safe behavior (do not activate unverified).
- **TC-010**: Partial bundle download is detected and rejected.
- **TC-011**: Unauthorized publish/activate attempt is blocked and audited.
- **TC-012**: Concurrent activation attempts are serialized (no split-brain).
- **TC-013**: Activation failure mid-flight leaves runtime on previous version (atomicity).
- **TC-014**: Rollback fails safe and surfaces operator-actionable diagnostics.

### Edge Cases

- **TC-015**: Key rotation does not break verification of previously signed bundles needed for audit.
- **TC-016**: Canary + config overrides interact correctly (which wins is documented).
- **TC-017**: Different regions/clusters converge to same active version within bounded time.
- **TC-018**: Bundle caching does not permit serving stale/incorrect versions across tenants.
- **TC-019**: Bundle retrieval for an old investigation is possible even after rollout.
- **TC-020**: Audit logs do not include full bundle contents (hashes/ids only).

### Non-Functional

- **TC-021**: Bundle verification and activation are fast enough for incident rollback.
- **TC-022**: Metrics exist for verification failures and rollout progress.
- **TC-023**: Alerts trigger on failed verification spikes or inability to load bundle.

### Security / Abuse

- **TC-024**: Only trusted keys can sign bundles; untrusted bundles never activate.
- **TC-025**: Bundle activation endpoints are protected by strong auth and least privilege.

## Implementation Notes

- Treat rule bundles like “policy code”: integrity and reproducibility are the product.

## Related Stories

- Blocks: None
- Blocked By: US-2
- Related: `features/privacy-retention-and-audit-controls.md`, `features/security-abuse-and-adversary-model.md`

