# backend/domain/rules/

Rule library (development-friendly structure).

Convention:
- Each rule lives in its own ordered folder: `_01_two_words_rule/`
- Each rule folder owns:
  - `00_code_explained.md`
  - implementation modules (`_00_rule.py`, etc.)
  - `tests/` with stdlib `unittest`

This is intentionally separate from API feature folders so your rule library can be tested without starting an HTTP server.

