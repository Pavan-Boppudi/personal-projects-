# ADR-0001: Session & Identity Management (JS SDK)

Date: 2026-01-31
Status: Accepted

## Context

The JS SDK must provide privacy-first identity primitives (device_id, session_id, session_pulse, optional user hashes) that are stable, safe by default, and compatible across browser, SSR, and restricted storage environments. These decisions refine the feature breakdowns for Session & Identity Management and align with SDK architecture best practices (DX, stability, compatibility).

## Decisions

1) Environment safety (SSR/Node)
Decision: No access to browser globals at import-time; all browser APIs are feature-detected at runtime.
Rationale: Prevents SSR crashes and supports Node/test environments.
Implications: Identity uses in-memory fallbacks when `window`/`document`/storage are unavailable and records capability reasons.

2) UUID generation strategy
Decision: Prefer `crypto.randomUUID()` when available; otherwise use `crypto.getRandomValues()`-based UUIDv4; fallback to an internal UUIDv4 generator with a diagnostic reason code.
Rationale: Strong randomness when possible, deterministic fallback when not.
Implications: A diagnostic reason code must be emitted when the fallback is used.

3) Device ID persistence and keying
Decision: Best-effort persistence with priority order: localStorage -> IndexedDB -> in-memory. Storage key defaults to `kbio_device_id` and supports a configurable override (`identity.device_id_storage_key`); when `app_id` is present, namespace the key to avoid cross-app collisions.
Rationale: Maximizes stability without blocking; supports multi-app pages; allows explicit control.
Implications: Persistence writes must be try/catch and time-bounded; degraded-mode behavior must be recorded.

4) Session ID and reset semantics
Decision: Session ID is per-tab UUIDv4. `kbio.reset()` generates a new session_id and resets session_pulse to 0 without rotating device_id.
Rationale: Stable per-tab correlation; reset should not alter device identity by default.
Implications: Reset must not mutate queued payloads; pulse resets only on reset/destroy.

5) Session pulse semantics
Decision: `session_pulse` increments exactly once per payload build (not send) and is strictly monotonic within a session. On overflow (>= Number.MAX_SAFE_INTEGER), reset to 0 and emit a diagnostic warning.
Rationale: Enables backend ordering and gap detection independent of transport order.
Implications: Must guard against concurrent builds and async re-entrancy to avoid duplicate increments.

6) Identity snapshots
Decision: `getIdentity()` and payload attachment use immutable, JSON-serializable snapshots (defensive copy + freeze).
Rationale: Prevents accidental mutation and supports logging/diagnostics safely.
Implications: Snapshot must be safe for structured clone and JSON.stringify.

7) Identify input validation
Decision: `identify()` accepts only hashed identifiers (default `sha256:<64-hex>`). Reject non-string values and cleartext email/username patterns; do not log hashes verbatim. Optional config can extend allowed hash prefixes.
Rationale: Enforces privacy-by-default and prevents accidental leakage of PII.
Implications: Invalid inputs must be rejected/dropped with diagnostics counters, without throwing.

8) clearIdentity behavior
Decision: `clearIdentity()` clears only user hashes; does not alter device_id, session_id, or session_pulse; safe to call pre-init or post-destroy.
Rationale: Logout/account switching should not reset device or session context.
Implications: Must be idempotent and safe even when identity is uninitialized.

9) Capability and failure classification
Decision: Storage failures are classified as `blocked`, `threw`, or `unavailable`, and surfaced in capability diagnostics with sanitized error info (no raw error messages).
Rationale: Consistent observability while avoiding sensitive data leakage.
Implications: Error normalization helper required; diagnostics must not include raw exception text.

10) Multi-tab device_id assist (opt-in)
Decision: When enabled, use BroadcastChannel with a versioned message envelope and strict schema validation. Channel name is namespaced by app_id. Only device_id is shared; identity.user is never shared.
Rationale: Improves device_id stability for restricted tabs without cross-app leakage.
Implications: Must ignore malformed messages safely and close BroadcastChannel/timers on destroy/reset.

11) Lifecycle and concurrency
Decision: Identity init is idempotent with a single in-flight init promise; destroy/re-init must cancel or await in-flight init and re-establish session_id/pulse while preserving device_id unless policy changes.
Rationale: Prevents races and corruption under concurrent init or re-init.
Implications: Requires locking/coalescing to ensure device_id/session_id are set exactly once per lifecycle.

## Notes

- Diagnostics must never contain secrets (api_key, raw user identifiers).
- All identity-related behavior respects privacy/consent gating and collection tiers.
