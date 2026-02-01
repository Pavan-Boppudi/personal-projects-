# Cross-browser & cross-device support checklist

## US-1 Capability matrix (behavioral detection)
- [x] Define capability schema covering storage, graphics, audio, network, input, environment hints
- [x] Behavioral storage checks (localStorage/sessionStorage/IndexedDB) with reason codes
- [x] Safe probes for capabilities (no permission prompts, time-bounded)
- [x] Attach capability matrix to every payload

## US-2 Degradation policy + module gating
- [x] Add config: compatibility.degradation_policy (collect_minimal | collect_standard | halt)
- [x] Declare module requirements (device: canvas/webgl, network: resource_timing, mouse: pointer/touch)
- [x] Gate modules/tier per policy; record missing_signals for disabled modules
- [x] Include capabilities + missing_signals in payload

## US-3 Mobile/touch normalization
- [x] PointerEvents primary, TouchEvents fallback with passive listeners
- [x] Keyboard collector remains mobile-safe (no crashes)
- [x] Visibility/pagehide freeze handling; avoid duplicate listeners on BFCache restore

## US-4 Safe API wrappers
- [x] Implement shared safe wrapper utilities (try/catch, timeout, stable reasons)
- [x] Standardize error classification (UNAVAILABLE_OR_BLOCKED/THREW/TIMEOUT)
- [x] Add integration examples (storage/WebGL/resource timing)

## US-5 Debug warnings for degraded signals
- [x] Define material degradation thresholds
- [x] Emit debug warnings (rate-limited) with capability, reason, recommended action

## US-6 Storage fallback matrix
- [x] Centralize storage capability detection
- [x] Deterministic fallback for identity + transport storage
- [x] Capability reporting includes storage reasons

## US-7 Cross-browser test matrix
- [x] Playwright projects for Chromium/Firefox/WebKit
- [x] Smoke test asserts SDK init, payload, capabilities presence
- [x] Document known browser differences (e.g., navigator.connection)

## US-8 Environment normalization
- [x] Best-effort browser name/version (UA-CH preferred)
- [x] Device class heuristic (desktop/mobile)
- [x] Avoid full UA string by default; no crashes if UA-CH missing

## US-9 Missing signals standardization
- [x] MissingSignal registry/types + dedupe helper
- [x] Integrate into collectors + capability manager
- [x] Ensure reasons align with allowed list; no sensitive data

## US-10 Fail-secure assessment gating
- [x] Define minimum viable capability set
- [x] Block assessments when policy=halt + missing critical caps
- [x] Structured KbioError with recommended_action=CHALLENGE

## US-11 BFCache hardening
- [x] pageshow/pagehide handling with idempotent start/stop guards
- [x] Transport resumes without duplicate timers
- [x] Optional capability revalidation on BFCache restore
