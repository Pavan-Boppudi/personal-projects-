"""In-memory config store with deterministic versioning."""

from __future__ import annotations

import hashlib
import json
from threading import Lock
from pathlib import Path

from backend.domain.config._00_models import WorkflowConfig


class InMemoryConfigStore:
    def __init__(self) -> None:
        self._lock = Lock()
        self._configs: dict[tuple[str, str], WorkflowConfig] = {}
        self._load_profiles()

    def get(self, *, tenant_id: str, workflow_id: str) -> WorkflowConfig:
        with self._lock:
            return self._configs.get((tenant_id, workflow_id), WorkflowConfig())

    def set(self, *, tenant_id: str, workflow_id: str, config: WorkflowConfig) -> None:
        with self._lock:
            self._configs[(tenant_id, workflow_id)] = config

    def version(self, *, tenant_id: str, workflow_id: str) -> str:
        cfg = self.get(tenant_id=tenant_id, workflow_id=workflow_id)
        raw = json.dumps(cfg.__dict__, sort_keys=True, separators=(",", ":")).encode("utf-8")
        return hashlib.sha256(raw).hexdigest()[:12]

    def _load_profiles(self) -> None:
        path = Path(__file__).resolve().with_name("threshold_profiles.json")
        if not path.exists():
            return
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except Exception:  # noqa: BLE001
            return
        profiles = data.get("profiles")
        if not isinstance(profiles, dict):
            return
        for workflow_id, cfg in profiles.items():
            if not isinstance(cfg, dict):
                continue
            review = cfg.get("review_threshold", 0.5)
            block = cfg.get("block_threshold", 0.65)
            overrides = cfg.get("rule_overrides", {})
            if not isinstance(overrides, dict):
                overrides = {}
            model_weight = cfg.get("model_weight", 0.6)
            config = WorkflowConfig(
                review_threshold=float(review),
                block_threshold=float(block),
                rule_overrides=overrides,
                model_weight=float(model_weight),
            )
            self._configs[("dev", str(workflow_id))] = config
