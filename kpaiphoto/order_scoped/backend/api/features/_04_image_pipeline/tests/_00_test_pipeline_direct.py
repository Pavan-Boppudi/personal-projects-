"""Feature test: run the pipeline directly (no mocks, no pytest)."""

from __future__ import annotations

import base64
import unittest

from backend.api.features._04_image_pipeline._20_pipeline import run_image_pipeline


_TINY_PNG = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAoMBgQGv0KkAAAAASUVORK5CYII="
)


class TestPipelineDirect(unittest.TestCase):
    def test_pipeline_returns_steps(self) -> None:
        result = run_image_pipeline(image_bytes=_TINY_PNG, filename="tiny.png", content_type="image/png")
        self.assertEqual(result["filename"], "tiny.png")
        self.assertEqual(result["content_type"], "image/png")
        self.assertEqual(result["size_bytes"], len(_TINY_PNG))

        step_names = [s["name"] for s in result["steps"]]
        self.assertIn("basic_metadata", step_names)
        self.assertIn("sha256", step_names)
        self.assertIn("image_sanity", step_names)
        self.assertIn("examination_tools", step_names)
        self.assertIn("forensic_signals", step_names)
        self.assertIn("metadata_analysis", step_names)
        self.assertIn("model_inference", step_names)
