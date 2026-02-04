"""Step test: image sanity step."""

from __future__ import annotations

import unittest

from backend.api.features._04_image_pipeline._30_steps._03_image_sanity._00_step import image_sanity_step


class TestImageSanityStep(unittest.TestCase):
    def test_detects_png_magic(self) -> None:
        png = b"\x89PNG\r\n\x1a\n" + b"\x00" * 16
        out = image_sanity_step(image_bytes=png, filename="f.png", content_type="image/png")
        self.assertTrue(out["ok"])
        self.assertEqual(out["details"]["detected_container"], "png")

    def test_unknown_bytes_returns_not_ok(self) -> None:
        out = image_sanity_step(image_bytes=b"not an image", filename="f.bin", content_type="application/octet-stream")
        self.assertFalse(out["ok"])
        self.assertIsNone(out["details"]["detected_container"])
