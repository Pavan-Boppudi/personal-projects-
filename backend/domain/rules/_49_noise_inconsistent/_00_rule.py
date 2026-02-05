"""IND[D] rule: noise residuals inconsistent with image detail."""

from __future__ import annotations


RULE_ID = "NOISE_INCONSISTENT_V1"
CATEGORY = "noise_texture"
RELIABILITY_CLASS = "IND[D]"

_MIN_NOISE_STD = 14.0
_MIN_NOISE_P95 = 32.0
_MIN_EDGE_DENSITY = 0.16


def evaluate(*, signals: dict) -> dict:
    noise_std = signals.get("noise_residual_std")
    noise_p95 = signals.get("noise_residual_p95")
    edge_density = signals.get("edge_density")
    if noise_std is None or noise_p95 is None or edge_density is None:
        return {"triggered": False, "strength": 0.0, "notes": "Missing noise/edge signals."}
    triggered = (
        float(noise_std) >= _MIN_NOISE_STD
        and float(noise_p95) >= _MIN_NOISE_P95
        and float(edge_density) >= _MIN_EDGE_DENSITY
    )
    return {
        "triggered": bool(triggered),
        "strength": 0.1 if triggered else 0.0,
        "notes": f"noise_std={noise_std:.2f} noise_p95={noise_p95:.1f} edge_density={edge_density:.3f}",
    }
