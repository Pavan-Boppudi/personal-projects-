---
name: python-backend-best-practices
description: Scaffold and enforce an ordered, documentation-first Python backend structure (FastAPI) with small single-purpose modules (avoid big files), per-folder `00_code_explained.md`, import-safe ordered naming (e.g. `_01_health_check`, `_00_settings.py`), stdlib `unittest` tests (no pytest), Kubernetes-ready manifests (Deployment/Service/HPA), and API best practices like versioned routing, probes, metrics, and rate limiting. Use when creating or refactoring a Python backend/API project into a clean, consistent, autoscaling-friendly structure.
---

# Python Backend Best Practices

## What this enables

- Create a predictable `backend/` structure with strict ordering.
- Keep Python files small and single-purpose (avoid “god files”).
- Keep every folder documented via `00_code_explained.md`.
- Keep tests “real” (prefer HTTP/integration or direct calls), using stdlib `unittest` (no pytest).
- Apply API best practices by default: versioned routing, consistent errors, request IDs, basic rate limiting, metrics.
- Deploy to Kubernetes with ready-to-edit manifests including Horizontal Pod Autoscaling (HPA).

## Quick start (recommended)

Run the scaffold script from the repo root:

```bash
python3 skills/python-backend-best-practices/scripts/scaffold_backend.py --root .
```
Use the script for the initial scaffold; add subsequent features using the “Workflow” section below.

## Non-negotiable conventions

- **Import-safe ordered names:** Python package/module names can’t start with digits, so ordered python code uses an underscore prefix:
  - Feature folders: `_01_health_check/`, `_02_user_profile/`, ...
  - Code modules: `_00_settings.py`, `_05_logging.py`, `_10_rate_limit.py`, ...
- **Every folder has docs:** `00_code_explained.md` in every folder.
- **Every folder has tests:** a `tests/` subfolder, using stdlib `unittest`.

## Workflow (when implementing a new feature)

1. Create a new feature folder under `backend/api/features/` named like `_02_two_words/`.
2. Add a router module (e.g. `_00_router.py`) with small endpoints and stable payload shapes.
3. Wire the router into `backend/api/api/_00_v1_router.py`.
4. Update `00_code_explained.md` in the folder(s) you touched.
5. Add at least one “real” test:
   - Call the handler directly, or
   - Add an HTTP-level integration test that hits the endpoint.

## References (load only when needed)

- Ordered structure and naming: `skills/python-backend-best-practices/references/ordered-structure.md`
- API best practices checklist: `skills/python-backend-best-practices/references/api-best-practices.md`
- Unittest (no pytest) strategy: `skills/python-backend-best-practices/references/testing-without-pytest.md`
