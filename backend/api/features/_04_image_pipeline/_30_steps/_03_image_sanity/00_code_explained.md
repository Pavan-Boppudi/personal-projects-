# backend/api/features/_04_image_pipeline/_30_steps/_03_image_sanity/

Pipeline step: minimal image sanity checks without heavy dependencies.

This does not decode the image; it only checks container “magic bytes” to identify common formats.

Files:
- `_00_step.py`: `image_sanity_step(...)` implementation.
- `tests/`: minimal unittest coverage.

