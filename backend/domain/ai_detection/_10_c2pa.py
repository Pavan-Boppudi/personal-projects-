"""C2PA provenance inspection helpers."""

from __future__ import annotations

import json
import os
import shutil
import subprocess
import tempfile
from pathlib import Path
from typing import Any

from backend.domain.ai_detection._00_config import AiDetectionConfig

_AI_TOOL_TERMS = (
    "midjourney",
    "stable diffusion",
    "stablediffusion",
    "sdxl",
    "dall-e",
    "dalle",
    "firefly",
    "runway",
    "comfyui",
    "automatic1111",
    "invokeai",
    "flux",
)

_AI_SOURCE_TERMS = (
    "trainedalgorithmicmedia",
    "trainedalgorithmicdata",
    "algorithmic",
    "generative",
    "synthetic",
)

_AI_ACTION_TERMS = (
    "generated",
    "synthetic",
    "ai",
)


def inspect_c2pa(*, image_bytes: bytes, filename: str | None, config: AiDetectionConfig) -> dict:
    """Inspect C2PA data using c2patool if available."""
    base = {
        "status": "disabled",
        "present": None,
        "validated": None,
        "ai_generated": None,
        "generator_names": [],
        "actions": [],
        "digital_source_types": [],
        "manifest_count": 0,
        "active_manifest": None,
        "validation_status": None,
        "error": None,
    }
    if not config.c2pa_enabled:
        return base

    tool = config.c2pa_tool_path or shutil.which("c2patool")
    if not tool:
        base.update({"status": "unavailable"})
        return base

    suffix = Path(filename).suffix if filename else ""
    if not suffix:
        suffix = ".bin"

    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            tmp.write(image_bytes)
            tmp_path = tmp.name

        proc = subprocess.run(
            [tool, tmp_path, "--json"],
            capture_output=True,
            text=True,
            timeout=config.c2pa_timeout_seconds,
            check=False,
        )
    except subprocess.TimeoutExpired:
        base.update({"status": "error", "error": "c2patool timeout"})
        return base
    except Exception as exc:  # noqa: BLE001
        base.update({"status": "error", "error": f"c2patool failed: {exc}"})
        return base

    if proc.returncode != 0:
        err = (proc.stderr or proc.stdout or "").strip()
        base.update({"status": "error", "error": err[:500] or "c2patool error"})
        return base

    raw = (proc.stdout or "").strip()
    if not raw:
        base.update({"status": "error", "error": "c2patool returned no output"})
        return base

    if len(raw.encode("utf-8")) > config.c2pa_max_json_bytes:
        base.update({"status": "error", "error": "c2patool output too large"})
        return base

    data = _parse_json(raw)
    if data is None:
        base.update({"status": "error", "error": "c2patool output not JSON"})
        return base

    summary = _summarize_c2pa(data)
    base.update(summary)
    base["status"] = "ok"
    return base


def _parse_json(raw: str) -> dict[str, Any] | list[Any] | None:
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        pass

    # Attempt to salvage JSON substring.
    start = raw.find("{")
    end = raw.rfind("}")
    if start != -1 and end != -1 and end > start:
        try:
            return json.loads(raw[start : end + 1])
        except json.JSONDecodeError:
            return None
    start = raw.find("[")
    end = raw.rfind("]")
    if start != -1 and end != -1 and end > start:
        try:
            return json.loads(raw[start : end + 1])
        except json.JSONDecodeError:
            return None
    return None


def _summarize_c2pa(data: dict[str, Any] | list[Any]) -> dict:
    summary = {
        "present": False,
        "validated": None,
        "ai_generated": None,
        "generator_names": [],
        "actions": [],
        "digital_source_types": [],
        "manifest_count": 0,
        "active_manifest": None,
        "validation_status": None,
        "error": None,
    }

    manifests = _find_manifest_dict(data)
    if isinstance(manifests, dict):
        summary["manifest_count"] = len(manifests)
        summary["present"] = len(manifests) > 0
    elif isinstance(manifests, list):
        summary["manifest_count"] = len(manifests)
        summary["present"] = len(manifests) > 0

    summary["active_manifest"] = _find_first_key(data, {"active_manifest", "active_manifest_id"})

    actions, digital_sources, generator_names, validation_hits = _scan_c2pa(data)
    summary["actions"] = actions
    summary["digital_source_types"] = digital_sources
    summary["generator_names"] = generator_names
    summary["validation_status"] = validation_hits

    validated = _interpret_validation(validation_hits)
    summary["validated"] = validated

    ai_generated = _infer_ai_generated(actions, digital_sources, generator_names)
    summary["ai_generated"] = ai_generated

    return summary


def _find_manifest_dict(data: dict[str, Any] | list[Any]) -> dict | list | None:
    if isinstance(data, dict):
        if "manifests" in data:
            return data.get("manifests")
        if "manifest" in data:
            return data.get("manifest")
        for value in data.values():
            found = _find_manifest_dict(value)
            if found is not None:
                return found
    elif isinstance(data, list):
        for item in data:
            found = _find_manifest_dict(item)
            if found is not None:
                return found
    return None


def _find_first_key(data: dict[str, Any] | list[Any], keys: set[str]) -> str | None:
    if isinstance(data, dict):
        for k, v in data.items():
            if str(k) in keys and isinstance(v, str):
                return v
        for v in data.values():
            found = _find_first_key(v, keys)
            if found is not None:
                return found
    elif isinstance(data, list):
        for item in data:
            found = _find_first_key(item, keys)
            if found is not None:
                return found
    return None


def _scan_c2pa(data: dict[str, Any] | list[Any]) -> tuple[list[str], list[str], list[str], list[str]]:
    actions: list[str] = []
    digital_sources: list[str] = []
    generator_names: list[str] = []
    validation_hits: list[str] = []

    stack: list[Any] = [data]
    while stack:
        node = stack.pop()
        if isinstance(node, dict):
            for key, value in node.items():
                key_lower = str(key).lower()
                if key_lower == "actions" and isinstance(value, list):
                    for entry in value:
                        if isinstance(entry, dict):
                            action = entry.get("action")
                            if action is not None:
                                actions.append(str(action))
                            digital = entry.get("digitalSourceType") or entry.get("digital_source_type")
                            if digital is not None:
                                digital_sources.append(str(digital))
                            software_agent = entry.get("softwareAgent")
                            _collect_names(software_agent, generator_names)
                if key_lower in {"claim_generator", "claim_generator_info", "generator"}:
                    _collect_names(value, generator_names)
                if "validation" in key_lower:
                    _collect_validation(value, validation_hits)
                stack.append(value)
        elif isinstance(node, list):
            stack.extend(node)
    return _unique(actions), _unique(digital_sources), _unique(generator_names), _unique(validation_hits)


def _collect_names(value: Any, names: list[str]) -> None:
    if value is None:
        return
    if isinstance(value, str):
        names.append(value)
        return
    if isinstance(value, dict):
        for key in ("name", "product", "software", "identifier"):
            if key in value and value[key]:
                names.append(str(value[key]))
        for v in value.values():
            _collect_names(v, names)
        return
    if isinstance(value, list):
        for item in value:
            _collect_names(item, names)


def _collect_validation(value: Any, hits: list[str]) -> None:
    if value is None:
        return
    if isinstance(value, str):
        hits.append(value)
        return
    if isinstance(value, dict):
        status = value.get("status")
        if status:
            hits.append(str(status))
        for v in value.values():
            _collect_validation(v, hits)
        return
    if isinstance(value, list):
        if not value:
            hits.append("valid")
        for item in value:
            _collect_validation(item, hits)


def _interpret_validation(hits: list[str]) -> bool | None:
    if not hits:
        return None
    lowered = [h.lower() for h in hits if isinstance(h, str)]
    if any("invalid" in h or "fail" in h or "error" in h for h in lowered):
        return False
    if any("valid" in h or "success" in h or "ok" == h for h in lowered):
        return True
    return None


def _infer_ai_generated(actions: list[str], digital_sources: list[str], generator_names: list[str]) -> bool:
    for src in digital_sources:
        lowered = src.lower()
        if any(term in lowered for term in _AI_SOURCE_TERMS):
            return True
    for action in actions:
        lowered = action.lower()
        if any(term in lowered for term in _AI_ACTION_TERMS):
            if "created" in lowered and "generated" not in lowered:
                continue
            return True
    for name in generator_names:
        lowered = name.lower()
        if any(term in lowered for term in _AI_TOOL_TERMS):
            return True
    return False


def _unique(values: list[str]) -> list[str]:
    seen: set[str] = set()
    out: list[str] = []
    for value in values:
        if value not in seen:
            seen.add(value)
            out.append(value)
    return out
