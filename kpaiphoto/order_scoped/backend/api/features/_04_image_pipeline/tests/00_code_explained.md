# backend/api/features/_04_image_pipeline/tests/

Feature-level tests for the image pipeline.

Strategy:
- Prefer calling the pipeline function directly for deterministic behavior.
- Keep HTTP-level integration tests in `backend/tests/` (start a real server).

