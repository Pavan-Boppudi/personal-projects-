"""
Scaffolding library (kept small and testable).

This module contains:
- Validation and normalization (import-safe ordered names)
- File writing logic
- A single `scaffold(...)` orchestration function
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path

from templates_backend import render_backend_templates
from templates_deploy import render_deploy_templates
from templates_root import render_root_templates


FEATURE_SLUG_RE = re.compile(r"^\d{2}_[a-z0-9]+_[a-z0-9]+$")


@dataclass(frozen=True)
class WriteStats:
    written: int
    skipped: int


def _write_text(path: Path, content: str, *, force: bool) -> bool:
    if path.exists() and not force:
        return False
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8")
    return True


def _normalize_feature_slug(slug: str) -> str:
    """
    Convert a user-provided feature slug (e.g. `01_health_check`) into an import-safe
    Python package folder name (e.g. `_01_health_check`).
    """
    slug = slug.strip()
    if not FEATURE_SLUG_RE.match(slug):
        raise ValueError(f"Invalid feature slug: {slug!r}. Expected NN_two_words (e.g. 02_user_profile).")
    return "_" + slug


def scaffold(*, root: Path, backend_dir: str, features: list[str], force: bool) -> WriteStats:
    """
    Create the scaffold under `root`.

    Notes:
    - Skips existing files by default to avoid clobbering real work.
    - Use `force=True` only when you want the templates to overwrite.
    """
    feature_dirs = [_normalize_feature_slug(s) for s in features]

    templates: dict[str, str] = {}
    templates.update(render_root_templates())
    templates.update(render_backend_templates(backend_dir=backend_dir, feature_dirs=feature_dirs))
    templates.update(render_deploy_templates())

    written = 0
    skipped = 0
    for rel, content in templates.items():
        path = root / rel.replace("backend/", f"{backend_dir}/", 1)
        did_write = _write_text(path, content, force=force)
        if did_write:
            written += 1
        else:
            skipped += 1

    return WriteStats(written=written, skipped=skipped)

