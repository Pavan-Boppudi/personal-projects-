# US-1: Publish npm package outputs (ESM+CJS+types)

**Feature**: SDK Distribution and Framework Integrations
**Size**: L
**Phase**: MVP
**Dependencies**: Build tooling

## Description

As a frontend developer, I want `npm install @kbio/web-sdk` to “just work” with TypeScript types and common bundlers, so integration is fast and predictable.

## Acceptance Criteria

- [ ] Package ships ESM build and CJS build
- [ ] Type declarations are published and usable by TS consumers
- [ ] `exports` map supports modern bundlers and Node resolution correctly
- [ ] Package can be imported without accessing browser globals (SSR-safe import)
- [ ] Versioned releases are reproducible (lock build inputs)

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Define package outputs and exports (S)
  - `main` (CJS), `module` (ESM), `types`
  - Conditional exports for `import`/`require`

- [ ] Configure build pipeline (M)
  - Produce ESM and CJS outputs
  - Generate `.d.ts` files
  - Ensure sourcemaps included

- [ ] Validate runtime entry points (S)
  - Ensure top-level imports do not touch `window`/`document`
  - Ensure side-effects are minimized for tree shaking

- [ ] Add publish-time validation scripts (S)
  - Verify files exist in package tarball
  - Verify `package.json` fields match build outputs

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

- **TC-001**: ESM import in Vite project works
- **TC-002**: CJS require in Node build step works
- **TC-003**: TypeScript sees exported types and autocompletion works

### Error Cases

- **TC-010**: Missing dist files fails publish validation
- **TC-011**: Incorrect exports map breaks import => caught by CI smoke test

### Edge Cases

- **TC-020**: Dual package hazard avoidance (no mixed default export confusion)
- **TC-021**: Source maps resolve correctly in devtools

### Performance Tests

- **TC-030**: Build output is stable and reproducible across runs (hash match) given same inputs

### Security Tests

- **TC-040**: CDN / packaging path never relies on `eval` or unsafe constructs (CSP-friendly)

### Additional Coverage (Audit)

- **TC-EX-001**: US-1: Publish npm package outputs (ESM+CJS+types) works in default configuration without errors.
- **TC-EX-002**: US-1: Publish npm package outputs (ESM+CJS+types) works with feature explicitly enabled/disabled via config (if supported).
- **TC-EX-003**: US-1: Publish npm package outputs (ESM+CJS+types) produces deterministic outputs for the same inputs/runtime state (where applicable).
- **TC-EX-010**: Invalid configuration values are rejected/clamped with an actionable reason code.
- **TC-EX-011**: Missing required configuration produces a clear error (without crashing the host app).
- **TC-EX-012**: External API used by US-1: Publish npm package outputs (ESM+CJS+types) throws; SDK degrades safely and records reason code.
- **TC-EX-020**: Private browsing / storage blocked environment does not crash and records degraded capability.
- **TC-EX-021**: SPA re-init (initialize twice) does not create duplicate listeners/timers.
- **TC-EX-022**: BFCache restore (`pageshow.persisted=true`) does not create duplicate loops and re-validates state.
- **TC-EX-023**: Iframe context works without cross-frame assumptions.
- **TC-EX-030**: Hot path work for US-1: Publish npm package outputs (ESM+CJS+types) stays within budgets (no long tasks attributable to SDK).
- **TC-EX-031**: Memory/queue growth stays bounded under sustained usage; drop policy is explicit when caps hit.
- **TC-EX-040**: No prohibited data is collected or transmitted by US-1: Publish npm package outputs (ESM+CJS+types) (no DOM text, no clipboard, no secrets).
- **TC-EX-041**: Consent denied/unknown (per policy) results in zero collection/transmission and explicit counters.
- **TC-EX-042**: No third-party network calls occur (requests only to configured endpoint, if any).
- **TC-EX-050**: Keyboard-only navigation and default browser behaviors are unaffected (no preventDefault by default).

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

- Treat `exports` map as the source of truth; document supported import patterns.
