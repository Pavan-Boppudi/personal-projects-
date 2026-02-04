"""Smoke tests for tamper detection."""

from __future__ import annotations

import io
import unittest

from PIL import Image

from backend.domain.localization._00_localize import localize_suspects
from backend.domain.signals._00_extract import extract_signals
from backend.domain.tamper_detection._50_run import run_tamper_detection


class TestTamperDetection(unittest.TestCase):
    def _make_image(self, fmt: str) -> bytes:
        image = Image.new("RGB", (128, 128), (120, 120, 120))
        buf = io.BytesIO()
        if fmt.upper() == "JPEG":
            image.save(buf, format="JPEG", quality=92)
        else:
            image.save(buf, format=fmt)
        return buf.getvalue()

    def test_tamper_detection_png(self) -> None:
        image_bytes = self._make_image("PNG")
        signals = extract_signals(image_bytes=image_bytes)
        localization = localize_suspects(image_bytes=image_bytes)
        result = run_tamper_detection(image_bytes=image_bytes, signals=signals, localization=localization)
        self.assertEqual(result.get("status"), "ok")
        self.assertIn(result.get("label"), {"tamper_high", "tamper_medium", "clean_likely", "unknown"})
        evidence = result.get("evidence") or {}
        self.assertIn("resampling", evidence)
        self.assertIn("copy_move", evidence)

    def test_tamper_detection_jpeg(self) -> None:
        image_bytes = self._make_image("JPEG")
        signals = extract_signals(image_bytes=image_bytes)
        localization = localize_suspects(image_bytes=image_bytes)
        result = run_tamper_detection(image_bytes=image_bytes, signals=signals, localization=localization)
        self.assertEqual(result.get("status"), "ok")
        evidence = result.get("evidence") or {}
        self.assertIn("double_jpeg", evidence)
        self.assertIn("jpeg_grid_anomaly", evidence)


if __name__ == "__main__":
    unittest.main()
