# Feature: Continuous Authentication & Event Modes

**Feature ID**: continuous-authentication-event-modes

## Overview

Dual-mode transmission system for JavaScript SDK supporting two distinct collection strategies:
- **Continuous Authentication Mode**: Auto-send behavioral data every N seconds for real-time risk scoring
- **Single Event Mode**: Collect data passively, transmit only on critical user actions (login, signup, transfer)
- **Hybrid Mode**: Both modes operate simultaneously for maximum coverage

The system enables flexible, configuration-driven data transmission with page-specific customization, buffer management, network resilience, and tab visibility handling.

## Summary

- **Total User Stories**: 17
- **Total Technical Tasks**: 94
- **Total Test Cases**: 428
- **Estimated Complexity**: 12-15 days

## Phase Breakdown

- **MVP**: 7 stories, 42 tasks, 317 test cases (5-7 days)
- **V1**: 5 stories, 28 tasks, 71 test cases (4-5 days)
- **V2**: 5 stories, 24 tasks, 40 test cases (3-4 days)

## User Stories

### MVP Phase (Core Functionality)

- [US-1: Continuous Authentication Timer Management](us-1.md) (Size: S, Deps: None)
- [US-2: Automatic Data Transmission on Timer](us-2.md) (Size: M, Deps: US-1, US-5)
- [US-3: Critical Action Event Listener Setup](us-3.md) (Size: S, Deps: None)
- [US-4: Single Event Data Transmission](us-4.md) (Size: M, Deps: US-3, US-5)
- [US-5: Transmission Payload Builder](us-5.md) (Size: M, Deps: US-7)
- [US-6: Buffer Lifecycle Management](us-6.md) (Size: S, Deps: US-7)
- [US-7: Collector Buffer Access APIs](us-7.md) (Size: S, Deps: None)

### V1 Phase (Enhanced Reliability)

- [US-8: Tab Visibility State Management](us-8.md) (Size: S, Deps: US-1)
- [US-9: Transmission Retry on Failure](us-9.md) (Size: M, Deps: US-2, US-4)
- [US-10: Hybrid Mode Support](us-10.md) (Size: M, Deps: US-2, US-4)
- [US-11: Session Pulse Management](us-11.md) (Size: S, Deps: US-5)
- [US-12: Transmission Mode Identification](us-12.md) (Size: XS, Deps: US-5)

### V2 Phase (Advanced Features)

- [US-13: Page-Specific Configuration](us-13.md) (Size: M, Deps: US-1, US-3)
- [US-14: Multiple Critical Actions](us-14.md) (Size: S, Deps: US-3)
- [US-15: URL Pattern Matching for Actions](us-15.md) (Size: S, Deps: US-3)
- [US-16: Configuration Update Handling](us-16.md) (Size: M, Deps: US-1, US-3)
- [US-17: Transmission Coordination](us-17.md) (Size: M, Deps: US-10)

## Dependency Graph

**Level 0** (No dependencies):
- US-1, US-3, US-7

**Level 1** (Depends on Level 0):
- US-5 (needs US-7)
- US-6 (needs US-7)
- US-8 (needs US-1)

**Level 2** (Depends on Level 1):
- US-2 (needs US-1, US-5)
- US-4 (needs US-3, US-5)
- US-11 (needs US-5)
- US-12 (needs US-5)
- US-13 (needs US-1, US-3)
- US-14 (needs US-3)
- US-15 (needs US-3)
- US-16 (needs US-1, US-3)

**Level 3** (Depends on Level 2):
- US-9 (needs US-2, US-4)
- US-10 (needs US-2, US-4)

**Level 4** (Depends on Level 3):
- US-17 (needs US-10)

## Implementation Strategy

### Phase 1: Foundation (MVP)
Start with Level 0 tasks in parallel:
1. Implement buffer access APIs (US-7) - enables payload building
2. Create timer infrastructure (US-1) - enables continuous auth
3. Set up event listeners (US-3) - enables single events

Then proceed to Level 1 and Level 2 sequentially.

### Phase 2: Reliability (V1)
Add error handling, retry logic, and hybrid mode support.

### Phase 3: Flexibility (V2)
Add advanced configuration, page-specific modes, and coordination.

## Architecture Components

**New Files:**
- `src/transmission/TransmissionManager.ts` - Orchestrator
- `src/transmission/ContinuousAuthController.ts` - Timer management
- `src/transmission/EventController.ts` - Action listener management
- `src/transmission/PayloadBuilder.ts` - Unified payload construction

**Modified Files:**
- `src/collectors/KeyboardCollector.ts` - Add buffer access methods
- `src/collectors/MouseCollector.ts` - Add buffer access methods
- `src/identity/IdentityManager.ts` - Add pulse increment logic
- `src/transmission/Transmitter.ts` - Enhanced retry logic

## Critical Success Factors

1. **Data Integrity**: No events lost, no duplicate transmissions
2. **Timing Accuracy**: Timer fires within ±100ms of configured interval
3. **Network Resilience**: Graceful handling of network failures
4. **Performance**: <100ms transmission overhead, <1MB memory usage
5. **Flexibility**: Page-specific configuration without code changes

## Testing Strategy

- **Unit Tests**: Each controller/builder component (40+ tests)
- **Integration Tests**: Timer + transmission flow (30+ tests)
- **End-to-End Tests**: Full user scenarios (20+ tests)
- **Performance Tests**: Memory, timing, network overhead (15+ tests)
- **Security Tests**: Payload validation, timing attacks (12+ tests)
- **Edge Case Tests**: Race conditions, simultaneous events (70+ tests)
