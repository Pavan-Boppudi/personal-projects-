"""Step test: basic metadata step."""

from __future__ import annotations

import unittest

from backend.api.features._04_image_pipeline._30_steps._01_basic_metadata._00_step import basic_metadata_step


class TestBasicMetadataStep(unittest.TestCase):
    def test_includes_expected_details(self) -> None:
        out = basic_metadata_step(image_bytes=b"abc", filename="f.png", content_type="image/png")
        self.assertEqual(out["name"], "basic_metadata")
        self.assertTrue(out["ok"])
        self.assertEqual(out["details"]["filename"], "f.png")
        self.assertEqual(out["details"]["content_type"], "image/png")
        self.assertEqual(out["details"]["size_bytes"], 3)

