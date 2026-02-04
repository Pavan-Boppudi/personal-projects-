# backend/api/features/_04_image_pipeline/

Image upload + synchronous processing pipeline.

Goal:
- Provide a single endpoint that accepts an image upload and runs "processes" sequentially (one after the other).
- Keep the pipeline modular so you can later swap in real detectors/models without refactoring the API surface.

Key files:
- `_00_router.py`: HTTP endpoint (`POST /v1/images/process`).
- `_10_models.py`: stable response schema.
- `_20_pipeline.py`: pipeline orchestration (runs steps in order).
- `_30_steps/`: small single-purpose step functions.

Notes:
- This is synchronous by design (per the current requirement). If/when you want async jobs (queue/worker), keep
  this pipeline code and move invocation into a worker.

