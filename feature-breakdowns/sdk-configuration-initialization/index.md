# Feature: SDK Configuration & Initialization

**Feature ID**: sdk-configuration-initialization

## Overview

Defines the Web SDK initialization contract (`kbio.init(config)`), including:
- required credentials (`app_id`, `api_key`, `endpoint`)
- privacy/consent configuration wiring
- collector enablement configuration
- transport configuration
- diagnostics configuration
- safe runtime configuration updates (`kbio.updateConfig(partialConfig)`)
- teardown (`kbio.destroy()`)

### Important Non-Goals (from the feature spec)

- The SDK must **not** auto-extract user identifiers from DOM/JWT/SSO.
- User identity is explicit via `kbio.identify()` (see `features/session-identity-management.md`).

## Summary
- **Total User Stories**: 15
- **Total Technical Tasks**: 95+
- **Total Test Cases**: 350+
- **Estimated Complexity**: 10-14 days

## Phase Breakdown
- **MVP**: 7 stories, ~6-8 days
- **V1**: 5 stories, ~3-5 days
- **V2**: 3 stories, ~2-3 days

## User Stories

### MVP Phase (Core Init + Safe Defaults)

- [US-1: Basic SDK Initialization](us-1.md) (Size: M, Deps: None)
- [US-2: Configuration Validation (exact error messages)](us-2.md) (Size: M, Deps: US-1)
- [US-3: Default Configuration Values](us-3.md) (Size: S, Deps: US-1)
- [US-4: Privacy configuration wiring (consent, tier, redaction)](us-4.md) (Size: M, Deps: US-1)
- [US-5: Transport configuration wiring (batching/retry/queue)](us-5.md) (Size: M, Deps: US-1)
- [US-6: Collector enablement configuration](us-6.md) (Size: M, Deps: US-1)
- [US-7: Init idempotency (double-init safe behavior)](us-7.md) (Size: M, Deps: US-1)

### V1 Phase (Integration Safety + Runtime Updates)

- [US-8: Critical Actions Configuration](us-8.md) (Size: L, Deps: US-1, US-5)
- [US-9: Page/selector validation safety (no-throw)](us-9.md) (Size: M, Deps: US-2)
- [US-10: Runtime Configuration Updates (`updateConfig`)](us-10.md) (Size: M, Deps: US-2)
- [US-11: Debug Mode and Logging (privacy-safe)](us-11.md) (Size: S, Deps: US-1)
- [US-12: Compatibility degradation policy configuration](us-12.md) (Size: M, Deps: Cross-browser)

### V2 Phase (Hardening + Teardown)

- [US-13: Security hardening of config updates (credential/endpoint protection)](us-13.md) (Size: M, Deps: US-2, US-10)
- [US-14: IndexedDB queue storage option (transport)](us-14.md) (Size: M, Deps: US-5)
- [US-15: Destroy semantics (cleanup listeners/timers/state)](us-15.md) (Size: M, Deps: US-7, US-5)

## Dependency Graph

### Level 0 (No dependencies)
- US-1

### Level 1 (Depends on Level 0)
- US-2, US-3, US-4, US-5, US-6, US-7, US-11

### Level 2 (Depends on Level 1)
- US-8, US-9, US-10, US-12

### Level 3 (Depends on Level 2)
- US-13, US-14, US-15

## Technical Architecture (Proposed)

### Core
- `ConfigManager` holds the effective config and applies safe defaults.
- `ConfigValidator` enforces exact validation rules and messages (per spec).
- `SDK` orchestrates init/updateConfig/destroy and delegates to managers.

### Integrations
- Identity is explicit via `kbio.identify()` (separate feature); configuration does not scrape identity.
- Privacy, transport, diagnostics, and compatibility managers are configured from `KbioConfig`.

