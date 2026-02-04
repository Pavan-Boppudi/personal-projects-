# backend/api/features/_02_readiness_check/

## What this folder is for

Readiness endpoint. In real systems, check critical dependencies here (DB, queues).

## Conventions used here

- Ordered naming:
  - Folders: `01_two_words_feature/` (2-word, snake_case, with a numeric prefix)
  - Python packages/modules: prefix with `_` so imports work (e.g. `_01_health_check/`, `_00_settings.py`)
  - Files: `_00_*.py`, `_05_*.py`, `_10_*.py` (use gaps so you can insert files later)
- Tests:
  - `tests/` exists in every folder created by this scaffold
  - Use stdlib `unittest` and prefer integration-style checks over mocks
- Documentation:
  - Keep this `00_code_explained.md` updated whenever you add/rename files
