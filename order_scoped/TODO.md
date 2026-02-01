# Ordered Implementation TODO (Order-Scoped)

This is a single, ordered checklist for implementing the Web SDK end-to-end. Follow it top-to-bottom; each step assumes the previous steps are complete and validated.

## How to use this list

- Treat each numbered section as a **gate**: do not proceed until the gate’s checks pass.
- Keep implementation aligned to the canonical specs in `features/` and the decompositions in `feature-breakdowns/`.
- If any step introduces a privacy or stability risk, stop and fix before continuing.

## Cross-cutting “Definition of Done” for every step

- [ ] No prohibited data is collected/transmitted (defense-in-depth: capture-time + serialization-time).
- [ ] No third-party network calls (only configured endpoint(s), if any).
- [ ] No uncaught exceptions; degraded behavior records explicit reason codes/counters.
- [ ] Payload remains schema-valid and within byte budgets (split when necessary).
- [ ] Hot-path work stays within budgets; no long tasks attributable to the SDK in representative flows.

## 0) Lock the contract (docs-first)

- [ ] Re-read `PRD-WebSDK.md` and confirm MVP scope (what must ship vs. what can wait).
- [ ] Re-read `ETHOS.md` and `features/ETHOS-AUDIT-2026-01-31.md`; confirm “unbreakable” invariants are non-negotiable.
- [ ] Confirm canonical payload schema and prohibited data rules are the source of truth: `features/sdk-data-payload-schema.md`.
- [ ] Produce a short “non-negotiables” checklist for PR reviews (prohibited data, third-party calls, idempotency, capture-time gating, budgets).

## 1) Core SDK skeleton + configuration (must exist before any collectors)

- [ ] Implement `features/sdk-configuration-initialization.md` (`feature-breakdowns/sdk-configuration-initialization/index.md`).
- [ ] Implement `features/session-identity-management.md` (`feature-breakdowns/session-identity-management/index.md`).
- [ ] Implement `features/privacy-consent-compliance-controls.md` (`feature-breakdowns/privacy-consent-compliance-controls/index.md`).
- [ ] Gate check: you can init/shutdown idempotently, and toggling consent/tier changes behavior immediately and deterministically.

## 2) Wire payload contract + serializer (everything depends on this)

- [ ] Implement `features/sdk-data-payload-schema.md` (`feature-breakdowns/sdk-data-payload-schema/index.md`).
- [ ] Ensure snake_case, schema_version, URL normalization, and idempotent `payload_id` rules are enforced everywhere.
- [ ] Gate check: schema validation can be run against representative samples; URL normalization defaults are verified.

## 3) Transport (batching/retry/idempotency) — required before “real” telemetry

- [ ] Implement `features/sdk-transport-batching-retry.md` (`feature-breakdowns/sdk-transport-batching-retry/index.md`).
- [ ] Verify: queue caps, retry/backoff, split-by-bytes behavior, unload-safe delivery (beacon/keepalive), and `X-Idempotency-Key`.
- [ ] Gate check: retries are byte-identical and dedupe-safe; offline/blocked storage paths are fail-safe and auditable.

## 4) Diagnostics + observability (so everything after is debuggable)

- [ ] Implement `features/sdk-observability-diagnostics.md` (`feature-breakdowns/sdk-observability-diagnostics/index.md`).
- [ ] Ensure `kbio.health()` / `kbio.getDiagnostics()` / event subscriptions exist early; use them to verify later steps.
- [ ] Gate check: diagnostics are bounded + sanitized; no payload dumps by default; exporter/persistence (if enabled) is safe.

## 5) Hardening layer (make the SDK “unbreakable” before adding more signals)

- [ ] Implement `features/sdk-data-collection-hardening.md` (`feature-breakdowns/sdk-data-collection-hardening/index.md`).
- [ ] Enforce: no third-party calls, prohibited-data defense-in-depth, capture-time gating, bounded resources, safe wrappers, unload safety.
- [ ] Gate check: hostile environments (missing APIs, blocked storage, CSP restrictions, prototype overrides) do not crash the host app.

## 6) Adaptive sampling/backpressure controller (keeps system stable under load)

- [ ] Implement `features/sdk-adaptive-sampling-backpressure.md` (`feature-breakdowns/sdk-adaptive-sampling-backpressure/index.md`).
- [ ] Verify controller actions only reduce collection (never increase invasiveness) and always record dropped/omitted signals explicitly.
- [ ] Gate check: sustained load produces controlled degradation (no oscillation) with explicit integrity counters/missing_signals.

## 7) Multi-tab coordination (optional but should land before large-scale rollout)

- [ ] Implement `features/sdk-multi-tab-coordination.md` (`feature-breakdowns/sdk-multi-tab-coordination/index.md`).
- [ ] Integrate with transport/controller so only leader runs background flush loops and pressure decisions don’t oscillate.
- [ ] Gate check: 3-tab scenario yields one leader; leader handoff works; BFCache restore does not duplicate timers.

## 8) Telemetry collectors (build in this dependency order)

### 8.1 Foundational collectors (shared context)

- [ ] Implement `features/device-fingerprinting-data-collection.md` (`feature-breakdowns/device-fingerprinting-data-collection/index.md`).
- [ ] Implement `features/network-fingerprinting-fraud-detection.md` (`feature-breakdowns/network-fingerprinting-fraud-detection/index.md`).
- [ ] Gate check: collectors obey tiering + consent/redaction and do not duplicate shared envelope blocks unnecessarily.

### 8.2 Behavior collectors (high-volume; must respect budgets + suppression)

- [ ] Implement `features/keyboard-behavioral-biometrics-data-collection.md` (`feature-breakdowns/keyboard-behavioral-biometrics-data-collection/index.md`).
- [ ] Implement `features/mouse-gesture-behavioral-biometrics-data-collection.md` (`feature-breakdowns/mouse-gesture-behavioral-biometrics-data-collection/index.md`).
- [ ] Gate check: hot paths are bounded; drop/backpressure is explicit; no content (keystrokes/DOM/coordinates) leaks onto the wire.

### 8.3 Integrator-provided app signals (allowlisted + bounded)

- [ ] Implement `features/sdk-custom-events-extensions.md` (`feature-breakdowns/sdk-custom-events-extensions/index.md`).
- [ ] Gate check: allowlists/deny-lists and byte/key caps are enforced; events are blocked when consent policy requires.

## 9) Product flows on top of telemetry (consumes the above)

- [ ] Implement `features/continuous-authentication-event-modes.md` (`feature-breakdowns/continuous-authentication-event-modes/index.md`).
- [ ] Implement `features/continuous-risk-scoring-api.md` (`feature-breakdowns/continuous-risk-scoring-api/index.md`).
- [ ] Gate check: critical actions produce single-event payloads correctly; continuous mode windows are stable and dedupe-safe.

## 10) Distribution + framework integrations (after core is stable)

- [ ] Implement `features/sdk-distribution-framework-integrations.md` (`feature-breakdowns/sdk-distribution-framework-integrations/index.md`).
- [ ] Validate ESM/CJS/types packaging and SSR-safe imports; add integration smoke tests.
- [ ] Gate check: package consumers can integrate without browser globals at import time; tree-shaking and types work.

## 11) Performance budget harness (CI gate before releases)

- [ ] Implement `features/sdk-performance-budget-harness.md` (`feature-breakdowns/sdk-performance-budget-harness/index.md`).
- [ ] Gate releases on bundle size, init/hot-path budgets, payload caps, unload delivery, and no sensitive log leakage.
- [ ] Gate check: CI produces artifacts (JSON/HTML) that identify regressions clearly without leaking sensitive data.

## 12) Release readiness (final checks)

- [ ] Run the automated “no prohibited data / no third-party calls” checks described in the hardening/security stories.
- [ ] Ensure docs are coherent (`features/README.md` + any top-level SDK README) and examples match the implemented API.
- [ ] Do an end-to-end staging validation: consent denied/unknown paths, redacted regions, offline buffering, multi-tab, BFCache restore, and payload schema validation.
- [ ] Create a rollback plan (how to disable collectors/tier via config quickly) and confirm kill-switch behavior is tested.

## Parallelizable work (do not block critical path)

- [ ] Draft distribution/integration smoke tests while core APIs stabilize (Step 10), but don’t publish until Steps 1–6 gates pass.
- [ ] Build the perf harness scaffolding (Step 11) early, then wire metrics in as each subsystem lands.
