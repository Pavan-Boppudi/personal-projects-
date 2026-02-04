# backend/

## What this folder is for

Backend runtime entrypoint (`main.py`), dependencies (`requirements.txt`), and top-level integration tests.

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

## Running tests

From `order_scoped/`:

```bash
python -m unittest discover -s backend -p "_*test*.py"
```
