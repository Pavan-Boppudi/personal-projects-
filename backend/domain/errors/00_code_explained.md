# backend/domain/errors/

Shared error types and error code taxonomy.

Goals:
- Stable `error_code` strings suitable for clients.
- Safe messages (no internal paths, stack traces, secrets).
- Minimal details payload (bounded, non-sensitive).

