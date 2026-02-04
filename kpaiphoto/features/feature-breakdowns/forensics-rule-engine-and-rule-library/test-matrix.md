# Test Matrix: Forensics Rule Engine and Rule Library

This file complements the per-user-story tests in `us-*.md` with an exhaustive, feature-specific test matrix.

## A. Rule Bundle Format and Validation

- **TM-A01**: Reject duplicate `rule_id` values with `RULE_BUNDLE_INVALID`.
- **TM-A02**: Reject unknown `category` values with `RULE_BUNDLE_INVALID`.
- **TM-A03**: Reject thresholds outside `[0,1]` with `RULE_BUNDLE_INVALID`.
- **TM-A04**: Reject missing `notes` template with `RULE_BUNDLE_INVALID`.
- **TM-A05**: Reject missing `preconditions` with `RULE_BUNDLE_INVALID`.
- **TM-A06**: Reject invalid JSON/YAML syntax with `RULE_BUNDLE_INVALID`.
- **TM-A07**: Accept additive rule addition within same `rule_library_version` only when allowed by policy (or require new version; choose and test).
- **TM-A08**: Removing a rule requires version bump; ensure enforcement.
- **TM-A09**: Semantic change to an existing rule requires version bump; ensure enforcement.
- **TM-A10**: Bundle includes manifest metadata (`rule_library_version`, build timestamp, checksum).

## B. Preconditions and Applicability

- **TM-B01**: JPEG-only rule is not evaluated for PNG input (`not_applicable` or omitted per contract).
- **TM-B02**: Rule requiring ROI does not execute when ROI missing (`not_applicable`).
- **TM-B03**: Rule requiring minimum resolution does not execute below threshold; sets quality flags.
- **TM-B04**: Heavily compressed input causes compression-sensitive rules to lower confidence or mark caveat.
- **TM-B05**: Signal extraction missing a required signal yields stable “insufficient signals” behavior (not crash).

## C. Determinism and Versioning

- **TM-C01**: Same image + same signals + same bundle version ⇒ identical triggered set and strengths.
- **TM-C02**: Strength outputs are deterministic and stable in floating point representation (define rounding/serialization).
- **TM-C03**: Output includes `rule_library_version` and rule evaluator version (if applicable).
- **TM-C04**: Regression fixture comparison fails CI if any rule’s behavior changes under same versions.

## D. Output Contract (Rule Evidence Report)

- **TM-D01**: Output includes triggered rule entries with `rule_id`, `category`, `triggered`, `strength`, and `notes`.
- **TM-D02**: Output includes `coverage.categories_evaluated` and `coverage.categories_triggered`.
- **TM-D03**: Output includes `coverage.quality_flags` for degraded inputs.
- **TM-D04**: Region-bearing rules include bounded region coordinates within image dimensions.
- **TM-D05**: Notes template renders safely without injection or missing variables.

## E. Category Independence and Corroboration

- **TM-E01**: Single weak metadata rule cannot elevate to high-confidence tampered outcome by itself.
- **TM-E02**: Two independent categories above threshold satisfy corroboration requirement.
- **TM-E03**: “High-confidence” rule flagged as such can satisfy corroboration alone (explicitly marked).
- **TM-E04**: Conflicting signals across categories result in reduced confidence and explicit caveats.

## F. Configuration (Enable/Disable and Threshold Tuning)

- **TM-F01**: Disable a rule for tenant/workflow removes it from evaluation deterministically.
- **TM-F02**: Adjust threshold for a rule affects trigger behavior and is reflected in `config_version`.
- **TM-F03**: Config changes are audited and authorized.
- **TM-F04**: Invalid config is rejected; last known good config remains active.

## G. Failure Modes / Safe Fallbacks

- **TM-G01**: Bundle signature mismatch causes safe failure with customer-safe message.
- **TM-G02**: Bundle missing/empty causes fallback to last known good version (if configured) or safe failure.
- **TM-G03**: Rule execution exception is caught and recorded; does not crash entire analysis.
- **TM-G04**: Time budget exceeded stops evaluation and returns partial coverage with explicit caveat (or fails safe; choose policy).

## H. Performance and Scale

- **TM-H01**: 50-rule bundle evaluates within time budget for typical inputs.
- **TM-H02**: 500-rule bundle evaluates within time budget or degrades gracefully via rule selection strategy.
- **TM-H03**: Rules requiring additional computations are bounded and rate-limited.
- **TM-H04**: Memory usage remains bounded under concurrency.

## I. Security / Integrity

- **TM-I01**: Rule bundle integrity verified (signature/checksum) before use.
- **TM-I02**: Rule bundle loading does not allow path traversal / arbitrary file reads.
- **TM-I03**: Notes templates do not allow injection (no raw HTML rendering in downstream surfaces unless sanitized).
- **TM-I04**: Authorization required to publish/activate a bundle version; action is audit logged.

