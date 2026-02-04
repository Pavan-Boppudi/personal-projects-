"""Step test: sha256 step."""

from __future__ import annotations

import hashlib
import unittest

from backend.api.features._04_image_pipeline._30_steps._02_sha256._00_step import sha256_step


class TestSha256Step(unittest.TestCase):
    def test_digest_matches_hashlib(self) -> None:
        b = b"abc"
        out = sha256_step(image_bytes=b, filename="f.png", content_type="image/png")
        self.assertEqual(out["name"], "sha256")
        self.assertTrue(out["ok"])
        self.assertEqual(out["details"]["sha256"], hashlib.sha256(b).hexdigest())

