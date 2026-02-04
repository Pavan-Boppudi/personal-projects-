# Ordered Python Backend Structure (Convention)

This skill enforces a *strict, ordered* structure so files/folders are easy to scan and keep consistent.

## Required root layout

Create a `backend/` folder that contains:

- `requirements.txt` (dependencies)
- `main.py` (FastAPI entrypoint)
- `00_code_explained.md` (human explanation of the folder)
- `tests/` (stdlib `unittest` integration-style tests)

Additionally, this skill scaffolds:

- `backend/app/` (app factory, middleware, error handlers)
- `deploy/` (Kubernetes manifests including HPA)
- `Dockerfile` / `.dockerignore` (containerization)

## Ordered naming rules

- **Feature folders:** `NN_two_words_feature/`
  - `NN` is a 2-digit number (e.g. `01`, `02`, `10`)
  - `two_words_feature` is exactly 2 words in `snake_case` (e.g. `health_check`)
- **Python import safety:** Python package/module names must be valid identifiers.
  - Use an underscore prefix for ordered python packages/modules: `_01_health_check/`, `_00_settings.py`, `_05_logging.py`, ...
- **Python files:** `_00_*.py`, `_05_*.py`, `_10_*.py`, ...
  - Use gaps (0, 5, 10, ...) so you can insert new files later without renaming everything.
  - Keep files small and single-purpose.
- **Documentation:** Every folder has a `00_code_explained.md`.
- **Tests:** Every folder has a `tests/` folder with `unittest` tests (avoid pytest).

## Router structure (as requested)

Create `backend/api/api/` for router composition:

- `backend/api/` is the application code root
- `backend/api/api/` aggregates routers and applies cross-cutting dependencies
- `backend/api/features/_NN_two_words/` holds feature routers and feature-local tests

## File size guideline

- Keep each Python module small and single-purpose (as a rule of thumb: well under ~500 lines).
- If a module grows, split by responsibility (settings vs. logging vs. middleware vs. error handlers, etc.).
