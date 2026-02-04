"""Config schema for scoring/decisioning."""

from __future__ import annotations

from dataclasses import dataclass, field


@dataclass(frozen=True)
class WorkflowConfig:
    review_threshold: float = 0.5
    block_threshold: float = 0.65
    rule_overrides: dict[str, dict[str, float | bool]] = field(default_factory=dict)
    model_weight: float = 0.6
