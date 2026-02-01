# kbio Web SDK Features Index

This folder contains the feature specifications for the kbio Web SDK, aligned to:
- `PRD-WebSDK.md` (product requirements)
- `ETHOS.md` (privacy-first, auditability, performance, fail-secure)

## Recommended Reading Order (SDK-Focused)

1. `features/sdk-distribution-framework-integrations.md`
2. `features/sdk-configuration-initialization.md`
3. `features/sdk-custom-events-extensions.md` (optional)
4. `features/privacy-consent-compliance-controls.md`
5. `features/cross-browser-cross-device-support.md`
6. `features/sdk-transport-batching-retry.md`
7. `features/sdk-observability-diagnostics.md`
8. `features/sdk-performance-budget-harness.md`
9. `features/sdk-adaptive-sampling-backpressure.md`
10. `features/sdk-multi-tab-coordination.md`
11. `features/continuous-authentication-event-modes.md`
12. Data collectors:
   - `features/session-identity-management.md`
   - `features/device-fingerprinting-data-collection.md`
   - `features/network-fingerprinting-fraud-detection.md`
   - `features/mouse-gesture-behavioral-biometrics-data-collection.md`
   - `features/keyboard-behavioral-biometrics-data-collection.md`
13. Decision API surface:
   - `features/continuous-risk-scoring-api.md`
14. Canonical wire schema:
   - `features/sdk-data-payload-schema.md`
15. Hardening checklist:
   - `features/sdk-data-collection-hardening.md`

## PRD Coverage Map

- PRD 4.1 Device Fingerprinting (MVP): `features/device-fingerprinting-data-collection.md`
- PRD 4.2 Network Intelligence (MVP): `features/network-fingerprinting-fraud-detection.md`
- PRD 4.3 Mouse Patterns (MVP): `features/mouse-gesture-behavioral-biometrics-data-collection.md`
- PRD 4.4 Keyboard Patterns (MVP): `features/keyboard-behavioral-biometrics-data-collection.md`
- PRD 4.5 Continuous Risk Scoring (MVP): `features/continuous-risk-scoring-api.md`
- PRD 4.6 Plug-and-Play SDK (MVP): `features/sdk-distribution-framework-integrations.md`, `features/sdk-configuration-initialization.md`
- PRD 4.7 Cross-Browser & Cross-Device Support (MVP): `features/cross-browser-cross-device-support.md`
- PRD 4.8 Privacy-First Architecture (MVP): `features/privacy-consent-compliance-controls.md`

## Cross-Cutting Foundations (Not Explicit PRD Sections)

- Transport reliability and efficiency: `features/sdk-transport-batching-retry.md`
- Observability and integration debugging: `features/sdk-observability-diagnostics.md`
