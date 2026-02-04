"""Deterministic rules engine for python-implemented rules."""

from __future__ import annotations

import hashlib
import importlib
import pkgutil
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class RuleHit:
    rule_id: str
    category: str
    reliability_class: str
    strength: float
    notes: str
    regions: list[dict] | None = None


def evaluate_rules(
    *,
    signals: dict,
    overrides: dict[str, dict[str, float | bool]] | None = None,
) -> tuple[str, dict]:
    hits: list[RuleHit] = []
    evaluated: list[tuple[str, str]] = []

    for mod in _discover_rule_modules():
        evaluated.append((mod.RULE_ID, mod.CATEGORY))
        if overrides and overrides.get(mod.RULE_ID, {}).get("disabled") is True:
            continue
        restore: dict[str, object] = {}
        if overrides and mod.RULE_ID in overrides:
            for name, value in overrides[mod.RULE_ID].items():
                if hasattr(mod, name):
                    restore[name] = getattr(mod, name)
                    setattr(mod, name, value)
        try:
            out = mod.evaluate(signals=signals)
        finally:
            for name, value in restore.items():
                setattr(mod, name, value)
        if out.get("triggered"):
            hits.append(
                RuleHit(
                    rule_id=mod.RULE_ID,
                    category=mod.CATEGORY,
                    reliability_class=mod.RELIABILITY_CLASS,
                    strength=float(out.get("strength", 0.0)),
                    notes=str(out.get("notes", "")),
                    regions=out.get("regions"),
                )
            )

    hits_sorted = sorted(hits, key=lambda h: h.rule_id)
    categories_evaluated = sorted({c for _, c in evaluated})
    categories_triggered = sorted({h.category for h in hits_sorted})
    quality_flags = sorted({h.rule_id for h in hits_sorted if h.reliability_class == "GATE[E]"})

    report = {
        "triggered_rules": [h.__dict__ for h in hits_sorted],
        "coverage": {
            "categories_evaluated": categories_evaluated,
            "categories_triggered": categories_triggered,
            "quality_flags": quality_flags,
        },
    }
    return _rule_library_version(), report


def _discover_rule_modules():
    import backend.domain.rules as rules_pkg

    for m in pkgutil.iter_modules(rules_pkg.__path__, rules_pkg.__name__ + "."):
        # Convention: rule package folder names start with "_"
        if not m.name.split(".")[-1].startswith("_"):
            continue
        mod = importlib.import_module(m.name + "._00_rule")
        yield mod


def _rule_library_version() -> str:
    import backend.domain.rules as rules_pkg

    base = Path(rules_pkg.__file__).parent
    h = hashlib.sha256()
    for p in sorted(base.rglob("_00_rule.py")):
        h.update(p.read_bytes())
    return h.hexdigest()[:12]
