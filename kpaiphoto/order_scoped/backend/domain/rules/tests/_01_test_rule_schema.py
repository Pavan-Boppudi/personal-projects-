"""Validate rule metadata against allowed reliability classes and categories."""

from __future__ import annotations

import importlib
import pkgutil
import unittest


ALLOWED_CATEGORIES = {
    "quality",
    "laundering",
    "metadata",
    "compression",
    "noise_texture",
    "copy_move",
    "edges_blending",
    "color_illumination",
    "resampling_geometry",
    "ocr_fields",
    "domain_specific",
    "replay",
    "provenance",
    "ml",
}

ALLOWED_RELIABILITY = {"FACT[A]", "FACT[B]", "GATE[E]", "IND[C]", "IND[D]"}


class TestRuleSchema(unittest.TestCase):
    def test_rule_metadata_is_valid(self) -> None:
        import backend.domain.rules as rules_pkg

        for mod in _discover_rule_modules(rules_pkg):
            self.assertIsInstance(mod.RULE_ID, str)
            self.assertIn(mod.CATEGORY, ALLOWED_CATEGORIES)
            self.assertIn(mod.RELIABILITY_CLASS, ALLOWED_RELIABILITY)


def _discover_rule_modules(rules_pkg) -> list[object]:
    modules: list[object] = []
    for m in pkgutil.iter_modules(rules_pkg.__path__, rules_pkg.__name__ + "."):
        if not m.name.split(".")[-1].startswith("_"):
            continue
        modules.append(importlib.import_module(m.name + "._00_rule"))
    return modules
