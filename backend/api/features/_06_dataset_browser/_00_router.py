"""Dataset browsing + analysis endpoints for UI."""

from __future__ import annotations

import mimetypes
import os
from pathlib import Path
from typing import Any

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import Response

from backend.domain.config._10_store import InMemoryConfigStore
from backend.domain.pipeline._00_run import run_analysis_pipeline
from backend.api.features._04_image_pipeline._20_pipeline import run_image_pipeline


router = APIRouter(tags=["datasets"])  # mounted under /v1

_IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp", ".tif", ".tiff"}


class DatasetSpec:
    def __init__(self, dataset_id: str, root: Path, label_hint: str) -> None:
        self.dataset_id = dataset_id
        self.root = root
        self.label_hint = label_hint


def _repo_root() -> Path:
    return Path(__file__).resolve().parents[5]


def _datasets_root() -> Path:
    override = os.getenv("DATASETS_ROOT")
    if override:
        return Path(override)
    repo_root = _repo_root()
    kpaiphoto_root = repo_root / "kpaiphoto" / "image_datasets"
    if kpaiphoto_root.exists():
        return kpaiphoto_root
    return repo_root / "image_datasets"


def _discover_datasets() -> list[DatasetSpec]:
    root = _datasets_root()
    datasets: list[DatasetSpec] = []

    if root.exists():
        datasets.append(DatasetSpec("image_datasets_root", root, "browse"))

    cashbowman_root = (
        root
        / "datasets"
        / "cashbowman"
        / "ai-generated-images-vs-real-images"
        / "versions"
        / "1"
    )
    if cashbowman_root.exists():
        datasets.append(DatasetSpec("cashbowman_ai_vs_real_v1", cashbowman_root, "ai_vs_real"))

    casia_root = root / "datasets" / "casia-dataset"
    for name in ("CASIA1", "CASIA2"):
        primary = casia_root / name
        alt = casia_root / "casia" / name
        if primary.exists():
            datasets.append(DatasetSpec(f"casia_{name.lower()}", primary, "tamper"))
        elif alt.exists():
            datasets.append(DatasetSpec(f"casia_{name.lower()}", alt, "tamper"))

    photo_root = root / "synthetic" / "photo_of_photo" / "v1"
    if photo_root.exists():
        datasets.append(DatasetSpec("photo_of_photo_v1", photo_root, "photo_of_photo"))

    return datasets


def _dataset_map() -> dict[str, DatasetSpec]:
    return {d.dataset_id: d for d in _discover_datasets()}


def _iter_images(root: Path):
    for path in root.rglob("*"):
        if path.is_file() and path.suffix.lower() in _IMAGE_EXTS:
            yield path


def _safe_path(root: Path, rel_path: str) -> Path:
    path = (root / rel_path).resolve()
    if root not in path.parents and path != root:
        raise HTTPException(status_code=400, detail="Invalid path.")
    if not path.exists() or not path.is_file():
        raise HTTPException(status_code=404, detail="Image not found.")
    if path.suffix.lower() not in _IMAGE_EXTS:
        raise HTTPException(status_code=415, detail="Unsupported file type.")
    return path


def _safe_dir(root: Path, rel_path: str | None) -> Path:
    rel = rel_path or ""
    path = (root / rel).resolve()
    if root not in path.parents and path != root:
        raise HTTPException(status_code=400, detail="Invalid path.")
    if not path.exists() or not path.is_dir():
        raise HTTPException(status_code=404, detail="Folder not found.")
    return path


def _workflow_for_dataset(dataset_id: str) -> str:
    if dataset_id.startswith("cashbowman"):
        return "ai_generated"
    if dataset_id.startswith("casia_"):
        return "ai_edited"
    if dataset_id.startswith("photo_of_photo"):
        return "photo_of_photo"
    return "ai_generated"


def _dataset_label(path: Path) -> str:
    lower = str(path).lower()
    sep = os.sep
    if f"{sep}aiartdata{sep}" in lower:
        return "positive"
    if f"{sep}realart{sep}" in lower:
        return "negative"
    if f"{sep}casia1{sep}sp{sep}" in lower:
        return "positive"
    if f"{sep}casia2{sep}tp{sep}" in lower:
        return "positive"
    if f"{sep}casia1{sep}au{sep}" in lower:
        return "negative"
    if f"{sep}casia2{sep}au{sep}" in lower:
        return "negative"
    if f"{sep}photo_of_photo{sep}" in lower and f"{sep}recaptured{sep}" in lower:
        return "positive"
    if f"{sep}photo_of_photo{sep}" in lower and f"{sep}original{sep}" in lower:
        return "negative"
    return "unknown"


@router.get("/datasets")
def list_datasets() -> dict[str, Any]:
    datasets = _discover_datasets()
    return {
        "datasets": [
            {
                "dataset_id": d.dataset_id,
                "root": str(d.root),
                "label_hint": d.label_hint,
            }
            for d in datasets
        ]
    }


@router.get("/datasets/{dataset_id}/items")
def list_items(
    dataset_id: str,
    limit: int | None = Query(default=500, ge=1, le=5000),
    offset: int | None = Query(default=0, ge=0),
) -> dict[str, Any]:
    dataset = _dataset_map().get(dataset_id)
    if dataset is None:
        raise HTTPException(status_code=404, detail="Dataset not found.")

    items = []
    total = 0
    for idx, path in enumerate(_iter_images(dataset.root)):
        total += 1
        if idx < offset:
            continue
        if limit is not None and len(items) >= limit:
            continue
        rel = path.relative_to(dataset.root).as_posix()
        items.append(
            {
                "rel_path": rel,
                "label": _dataset_label(path),
                "size_bytes": path.stat().st_size,
                "ext": path.suffix.lower(),
            }
        )

    return {
        "dataset_id": dataset.dataset_id,
        "total": total,
        "offset": offset,
        "limit": limit,
        "items": items,
    }


@router.get("/datasets/{dataset_id}/tree")
def list_tree(dataset_id: str, rel_path: str | None = Query(default=None)) -> dict[str, Any]:
    dataset = _dataset_map().get(dataset_id)
    if dataset is None:
        raise HTTPException(status_code=404, detail="Dataset not found.")
    root = dataset.root
    base = _safe_dir(root, rel_path)

    dirs: list[dict[str, Any]] = []
    for entry in sorted(base.iterdir(), key=lambda p: (not p.is_dir(), p.name.lower())):
        rel = entry.relative_to(root).as_posix()
        if entry.is_dir():
            dirs.append({"name": entry.name, "rel_path": rel})

    return {
        "dataset_id": dataset_id,
        "rel_path": rel_path or "",
        "dirs": dirs,
        "files": [],
    }


@router.get("/datasets/{dataset_id}/images")
def list_images(dataset_id: str, rel_path: str | None = Query(default=None)) -> dict[str, Any]:
    dataset = _dataset_map().get(dataset_id)
    if dataset is None:
        raise HTTPException(status_code=404, detail="Dataset not found.")
    root = dataset.root
    base = _safe_dir(root, rel_path)

    files: list[dict[str, Any]] = []
    for entry in sorted(base.iterdir(), key=lambda p: p.name.lower()):
        if entry.is_file() and entry.suffix.lower() in _IMAGE_EXTS:
            files.append(
                {
                    "name": entry.name,
                    "rel_path": entry.relative_to(root).as_posix(),
                    "size_bytes": entry.stat().st_size,
                    "ext": entry.suffix.lower(),
                }
            )

    return {
        "dataset_id": dataset_id,
        "rel_path": rel_path or "",
        "files": files,
    }


@router.get("/datasets/{dataset_id}/image")
def fetch_image(dataset_id: str, rel_path: str = Query(...)) -> Response:
    dataset = _dataset_map().get(dataset_id)
    if dataset is None:
        raise HTTPException(status_code=404, detail="Dataset not found.")
    path = _safe_path(dataset.root, rel_path)
    content_type, _ = mimetypes.guess_type(path.name)
    body = path.read_bytes()
    return Response(content=body, media_type=content_type or "application/octet-stream")


@router.get("/datasets/{dataset_id}/analyze")
def analyze_image(dataset_id: str, rel_path: str = Query(...)) -> dict[str, Any]:
    dataset = _dataset_map().get(dataset_id)
    if dataset is None:
        raise HTTPException(status_code=404, detail="Dataset not found.")
    path = _safe_path(dataset.root, rel_path)
    image_bytes = path.read_bytes()
    content_type, _ = mimetypes.guess_type(path.name)

    pipeline_result = run_image_pipeline(
        image_bytes=image_bytes,
        filename=path.name,
        content_type=content_type,
    )

    workflow_id = _workflow_for_dataset(dataset_id)
    cfg_store = InMemoryConfigStore()
    cfg = cfg_store.get(tenant_id="dev", workflow_id=workflow_id)
    cfg_version = cfg_store.version(tenant_id="dev", workflow_id=workflow_id)
    analysis_result = run_analysis_pipeline(
        image_bytes=image_bytes,
        config_version=cfg_version,
        config=cfg,
        workflow_id=workflow_id,
        filename=path.name,
    )

    decision = analysis_result.get("decision") if isinstance(analysis_result, dict) else None
    rules = analysis_result.get("rules", {}) if isinstance(analysis_result, dict) else {}
    triggered = rules.get("triggered_rules", []) if isinstance(rules, dict) else []

    return {
        "dataset_id": dataset_id,
        "rel_path": rel_path,
        "label": _dataset_label(path),
        "workflow_id": workflow_id,
        "decision": decision,
        "rules": {
            "triggered_rules": triggered,
            "coverage": rules.get("coverage") if isinstance(rules, dict) else None,
        },
        "pipeline": pipeline_result,
        "analysis": analysis_result,
    }


@router.get("/datasets/{dataset_id}/run")
def run_folder(
    dataset_id: str,
    rel_path: str | None = Query(default=None),
    max_images: int = Query(default=200, ge=1, le=5000),
    recursive: bool = Query(default=True),
) -> dict[str, Any]:
    dataset = _dataset_map().get(dataset_id)
    if dataset is None:
        raise HTTPException(status_code=404, detail="Dataset not found.")
    root = dataset.root
    base = _safe_dir(root, rel_path)

    paths = list(base.rglob("*") if recursive else base.iterdir())
    images: list[Path] = [p for p in paths if p.is_file() and p.suffix.lower() in _IMAGE_EXTS]
    images = images[:max_images]

    workflow_id = _workflow_for_dataset(dataset_id)
    cfg_store = InMemoryConfigStore()
    cfg = cfg_store.get(tenant_id="dev", workflow_id=workflow_id)
    cfg_version = cfg_store.version(tenant_id="dev", workflow_id=workflow_id)

    results: list[dict[str, Any]] = []
    for path in images:
        try:
            image_bytes = path.read_bytes()
            content_type, _ = mimetypes.guess_type(path.name)
            pipeline_result = run_image_pipeline(
                image_bytes=image_bytes,
                filename=path.name,
                content_type=content_type,
            )
            analysis_result = run_analysis_pipeline(
                image_bytes=image_bytes,
                config_version=cfg_version,
                config=cfg,
                workflow_id=workflow_id,
                filename=path.name,
            )

            decision = analysis_result.get("decision") if isinstance(analysis_result, dict) else None
            rules = analysis_result.get("rules", {}) if isinstance(analysis_result, dict) else {}
            triggered = rules.get("triggered_rules", []) if isinstance(rules, dict) else []

            results.append(
                {
                    "rel_path": path.relative_to(root).as_posix(),
                    "label": _dataset_label(path),
                    "status": "completed",
                    "decision": decision,
                    "rules": {"triggered_rules": triggered},
                    "pipeline": pipeline_result,
                    "analysis": analysis_result,
                }
            )
        except Exception as exc:  # noqa: BLE001
            results.append(
                {
                    "rel_path": path.relative_to(root).as_posix(),
                    "label": _dataset_label(path),
                    "status": "failed",
                    "error": str(exc),
                }
            )

    return {
        "dataset_id": dataset_id,
        "rel_path": rel_path or "",
        "workflow_id": workflow_id,
        "total": len(images),
        "results": results,
    }
