# backend/domain/

Domain logic that is independent of HTTP transport (FastAPI).

Guideline:
- Anything that could be used by multiple endpoints (rules, detectors, scoring, explainability) lives here.
- Keep it organized as “one concept per folder” so you can review/replace components easily.

