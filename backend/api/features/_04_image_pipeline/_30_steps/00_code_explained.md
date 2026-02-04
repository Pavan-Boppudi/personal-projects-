# backend/api/features/_04_image_pipeline/_30_steps/

Small, single-purpose pipeline step functions.

Conventions:
- Each step returns a dict matching `PipelineStepResult` (name, ok, details).
- Steps must be deterministic and side-effect free by default.
- Each step lives in its own folder (easy to review, test, and delete independently).
