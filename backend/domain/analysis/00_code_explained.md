# backend/domain/analysis/

Analysis lifecycle primitives (IDs, status, in-memory store).

This is intentionally storage-agnostic:
- A production implementation can replace the in-memory store with DB/redis.
- The API layer should only depend on these interfaces/types.

