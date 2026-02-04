# Test Matrix: AI-Generated and Edited Image Detection

This file complements the per-user-story test cases in `us-*.md` with additional feature-specific and cross-cutting scenarios.

## From Spec: Edge Cases

- **TM-SPEC-E01**: Heavily recompressed / screenshot inputs (expected behavior matches spec)
- **TM-SPEC-E02**: Legitimate synthetic content (expected behavior matches spec)
- **TM-SPEC-E03**: AI-generated images postprocessed to look like phone photos (expected behavior matches spec)

## From Spec: Error Scenarios

- **TM-SPEC-R01**: Inference timeout (safe failure, stable error codes)
- **TM-SPEC-R02**: Model unavailable (safe failure, stable error codes)

## Validation & Contract

- **TM-CN-V01**: Rejects malformed inputs with stable error codes and remediation hints
- **TM-CN-V02**: Backwards-compatible schema evolution (additive changes only within version)
- **TM-CN-V03**: Deterministic outputs under pinned versions/config
- **TM-CN-V04**: Bounded payload sizes and bounded field lengths

## API / Integration

- **TM-CN-A01**: Correct HTTP status mapping (400/401/403/404/409/413/415/429/5xx) per contract
- **TM-CN-A02**: Idempotency behavior defined and tested for safe retries
- **TM-CN-A03**: Rate limiting does not leak cross-tenant existence

## UI / Accessibility

- **TM-CN-U01**: Keyboard navigation covers all interactive elements
- **TM-CN-U02**: Focus management correct on dialogs/overlays and error states
- **TM-CN-U03**: Screen reader labels are meaningful (no unlabeled controls)
- **TM-CN-U04**: Loading/empty/error states are accessible and informative

## ML / Inference

- **TM-CN-M01**: Model unavailable / timeout maps to safe behavior and stable error codes
- **TM-CN-M02**: Model version and calibration version included in outputs
- **TM-CN-M03**: Threshold changes are versioned and reproducible in investigations

## Privacy / Audit

- **TM-CN-P01**: Retention settings enforced (artifact availability matches policy)
- **TM-CN-P02**: Audit logs written for security-sensitive actions and config changes
- **TM-CN-P03**: Exports are redacted and tenant-scoped

## Observability

- **TM-CN-O01**: Metrics exist for latency, error rates, throughput, and saturation
- **TM-CN-O02**: Alerts can detect regressions without flapping (windowing/hysteresis)
- **TM-CN-O03**: Tracing links requests/jobs to downstream stages with correlation IDs

## Security / Abuse

- **TM-CN-S01**: Tenant isolation enforced (no cross-tenant leaks via identifiers or timing)
- **TM-CN-S02**: Injection attempts do not reach downstream stores unsanitized
- **TM-CN-S03**: No sensitive data leaks via logs, error messages, or exports
