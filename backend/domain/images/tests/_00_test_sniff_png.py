"""Tests for PNG sniffing."""

from __future__ import annotations

import base64
import unittest

from backend.domain.images._10_sniff import sniff_image_facts


_TINY_PNG_1X1 = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAoMBgQGv0KkAAAAASUVORK5CYII="
)


class TestSniffPng(unittest.TestCase):
    def test_sniff_png_container(self) -> None:
        facts = sniff_image_facts(_TINY_PNG_1X1)
        self.assertEqual(facts.container, "png")
        self.assertEqual(facts.width, 1)
        self.assertEqual(facts.height, 1)

