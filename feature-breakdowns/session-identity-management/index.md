# Feature: Session & Identity Management

**Feature ID**: session-identity-management

## Overview

Privacy-first identity primitives that attach stable, correlation-safe identifiers to every payload:
- Best-effort persistent `device_id`
- Per-tab `session_id`
- Monotonic `session_pulse` (increments per payload build/send)
- Optional, explicit user hashes via `kbio.identify()` (never auto-extracted)

## Summary
- **Total User Stories**: 10
- **Total Technical Tasks**: 70+
- **Total Test Cases**: 220+
- **Estimated Complexity**: 6-9 days

## Phase Breakdown
- **MVP**: 6 stories, ~4-6 days
- **V1**: 3 stories, ~2-3 days
- **V2**: 1 story, ~1 day

## User Stories

### MVP Phase

- [US-1: Attach identity context to every payload](us-1.md) (Size: M, Deps: None)
- [US-2: Device ID lifecycle and persistence](us-2.md) (Size: M, Deps: US-1)
- [US-3: Session ID lifecycle and reset semantics](us-3.md) (Size: M, Deps: US-1)
- [US-4: Monotonic pulse ordering + gap visibility](us-4.md) (Size: S, Deps: US-1)
- [US-5: Explicit `identify()`](us-5.md) (Size: M, Deps: US-1)
- [US-6: `clearIdentity()`](us-6.md) (Size: S, Deps: US-5)

### V1 Phase

- [US-7: `getIdentity()`](us-7.md) (Size: S, Deps: US-1)
- [US-8: Storage failure classification and capability reporting](us-8.md) (Size: M, Deps: US-2)
- [US-9: Optional multi-tab device id assist](us-9.md) (Size: M, Deps: US-2)

### V2 Phase

- [US-10: Hardening for concurrency and re-init](us-10.md) (Size: M, Deps: US-2, US-3)

## Dependency Graph

### Level 0 (No dependencies)
- US-1

### Level 1 (Depends on Level 0)
- US-2, US-3, US-4, US-5, US-6

### Level 2 (Depends on Level 1)
- US-7, US-8, US-9

### Level 3 (Depends on Level 2)
- US-10

## Technical Architecture

### New Components (Proposed)
- `src/identity/IdentityManager.ts` - Source of truth for device/session/pulse/user hashes
- `src/identity/DeviceIdStore.ts` - Best-effort persistence strategy (localStorage/IndexedDB/memory)
- `src/identity/SessionManager.ts` - Per-tab session id + pulse

### Modified Components (Proposed)
- `src/core/PayloadBuilder.ts` - Always attaches `identity` block from `IdentityManager`
- `src/core/SDK.ts` - Exposes `identify()`, `clearIdentity()`, `getIdentity()`, `reset()`

## SDK Builder Enhancements (JS)

- **Environment-safe identity primitives**: no `window`/`document`/`localStorage` access at import-time; all access is feature-detected at runtime with graceful fallbacks.
- **UUID strategy**: prefer `crypto.randomUUID` or `crypto.getRandomValues` when available; fallback to internal UUIDv4 generator with a diagnostic reason code.
- **Typed API surface**: export `IdentifyInput`, `IdentityContext`, and `IdentitySnapshot` types; snapshots are JSON-serializable and immutable.
- **Lifecycle hygiene**: identity subsystems participate in `init()`/`destroy()`; cleanup timers, BroadcastChannel handles, and in-flight promises.
- **Configurability**: allow storage key prefix/namespace and optional disablement of persistence or multi-tab assist.
