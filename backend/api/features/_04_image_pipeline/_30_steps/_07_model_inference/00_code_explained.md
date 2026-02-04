# backend/api/features/_04_image_pipeline/_30_steps/_07_model_inference/

Pipeline step: run the existing lightweight model artifacts to score AI-generated, AI-edited, and photo-of-photo signals.

Notes:
- Uses the same feature extractor as the analysis pipeline (signals + rule stats).
- Returns model scores and per-workflow decisions; missing artifacts are surfaced as a warning.
