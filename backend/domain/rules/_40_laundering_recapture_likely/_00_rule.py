"""IND[D] rule: Recapture (photo-of-screen/print) likely."""

from __future__ import annotations

from backend.domain.rules.shared import pixels_from


RULE_ID = "LAUNDERING_RECAPTURE_LIKELY_V1"
CATEGORY = "laundering"
RELIABILITY_CLASS = "IND[D]"

_MIN_PIXELS = 120_000
_MIN_SCORE = 0.7


def evaluate(*, signals: dict) -> dict:
    pixels = pixels_from(signals)
    if pixels is not None and pixels < _MIN_PIXELS:
        return {"triggered": False, "strength": 0.0, "notes": f"pixels={pixels} < {_MIN_PIXELS}"}
    moire = _as_float(signals.get("moire_score"))
    banding = _as_float(signals.get("banding_score"))
    halftone = _as_float(signals.get("halftone_score"))
    best = _best_score(moire, banding, halftone)
    if best is None:
        return {"triggered": False, "strength": 0.0, "notes": "Missing recapture signals."}
    triggered = best >= _MIN_SCORE
    notes = f"moire={_fmt(moire)} banding={_fmt(banding)} halftone={_fmt(halftone)}"
    return {
        "triggered": bool(triggered),
        "strength": 0.35 if triggered else 0.0,
        "notes": notes,
    }


def _best_score(*values: float | None) -> float | None:
    present = [v for v in values if v is not None]
    if not present:
        return None
    return float(max(present))


def _as_float(value: object) -> float | None:
    if value is None:
        return None
    try:
        return float(value)
    except Exception:  # noqa: BLE001
        return None


def _fmt(value: float | None) -> str:
    if value is None:
        return "none"
    return f"{value:.2f}"
