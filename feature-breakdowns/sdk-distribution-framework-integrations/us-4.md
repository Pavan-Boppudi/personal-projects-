# US-4: CDN build (UMD/IIFE) with SRI + version pinning

**Feature**: SDK Distribution and Framework Integrations
**Size**: M
**Phase**: MVP
**Dependencies**: US-1

## Description

As a developer, I want a CDN-deliverable build for quick trials, with security guidance (version pinning + SRI), so evaluation is easy without encouraging unsafe “latest” usage in production.

## Acceptance Criteria

- [ ] Build outputs include a CDN-friendly artifact (UMD/IIFE) that can be loaded via `<script>`
- [ ] CDN URL guidance is version-pinned (never “latest” for production)
- [ ] Subresource Integrity (SRI) hashes are published for CDN artifacts
- [ ] Artifact is CSP-friendly (no `eval`, no inline-script requirement)
- [ ] Loading the CDN bundle does not access browser globals until `kbio.init` is called

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Add UMD/IIFE build output in build pipeline (M)
- [ ] Produce SRI hashes for artifacts (S)
- [ ] Add documentation snippet for script-tag usage (S)
- [ ] Add CI smoke test for CDN bundle load (S)

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.
- [ ] **Cross-browser validation** (S) - Verify behavior on Chrome/Firefox/Safari and record known quirks.

## Test Cases

### Happy Path

- **TC-001**: CDN bundle loads in a blank HTML page without errors
- **TC-002**: `kbio.init` works after loading bundle via `<script>`
- **TC-003**: SRI hash matches built artifact

### Error Cases

- **TC-010**: Wrong SRI hash causes browser to block script (documented expected behavior)

### Security/Privacy Tests

- **TC-040**: Bundle does not rely on `eval` (CSP-safe)
- **TC-041**: Guidance explicitly discourages unpinned CDN URLs in production

### Additional Coverage (Audit)

- **TC-EX-001**: US-4: CDN build (UMD/IIFE) with SRI + version pinning works in default configuration without errors.
- **TC-EX-002**: US-4: CDN build (UMD/IIFE) with SRI + version pinning works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-4: CDN build (UMD/IIFE) with SRI + version pinning produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-4: CDN build (UMD/IIFE) with SRI + version pinning throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-4: CDN build (UMD/IIFE) with SRI + version pinning stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-4: CDN build (UMD/IIFE) with SRI + version pinning (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).
- **TC-EX-051**: Cross-browser behavior verified on Chrome/Firefox/Safari with graceful fallbacks.
- **TC-EX-060**: US-4: CDN build (UMD/IIFE) with SRI + version pinning degraded-mode reason codes are stable and documented.
- **TC-EX-061**: US-4: CDN build (UMD/IIFE) with SRI + version pinning degraded-mode reason codes are stable and documented.

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Prefer providing a “trial” path while steering serious customers toward npm + pinned versions.
