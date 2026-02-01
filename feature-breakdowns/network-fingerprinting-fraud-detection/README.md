# Network Telemetry Data Collection — Feature Breakdown

This directory breaks down `features/network-fingerprinting-fraud-detection.md` (Network Telemetry Data Collection) into atomic implementation tasks and exhaustive test coverage.

## Important Alignment Notes

This feature is **network telemetry collection only**:
- No third-party calls (no browser calls to IP/geo/reputation providers)
- No client-side “public IP discovery”
- No DNS probing
- No WebRTC “IP leak detection” (boolean availability only)
- Backend derives IP/ASN/geo from the configured first-party endpoint request

## Files

- `index.md`: roadmap + dependency graph
- `us-1.md` … `us-8.md`: detailed user stories (tasks + tests)

