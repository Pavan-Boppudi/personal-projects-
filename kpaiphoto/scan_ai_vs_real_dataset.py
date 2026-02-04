from __future__ import annotations

import argparse
import json
import mimetypes
import os
import random
import sys
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterable


IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp", ".tif", ".tiff"}
AI_KEYWORDS = {
    "ai",
    "aiart",
    "aigen",
    "generated",
    "generative",
    "midjourney",
    "stable",
    "diffusion",
    "dalle",
    "sdxl",
}
REAL_KEYWORDS = {"photo", "photograph", "camera", "dslr"}


@dataclass(frozen=True)
class LabelRule:
    label: str
    reason: str


@dataclass(frozen=True)
class DatasetSpec:
    dataset_id: str
    root: Path


def _iter_images(root: Path) -> Iterable[Path]:
    for path in root.rglob("*"):
        if path.is_file() and path.suffix.lower() in IMAGE_EXTS:
            yield path


def _discover_dataset_roots(repo_root: Path) -> list[DatasetSpec]:
    roots: list[DatasetSpec] = []

    cashbowman_root = (
        repo_root
        / "image_datasets"
        / "datasets"
        / "cashbowman"
        / "ai-generated-images-vs-real-images"
        / "versions"
        / "1"
    )
    if cashbowman_root.exists():
        roots.append(DatasetSpec("cashbowman_ai_vs_real_v1", cashbowman_root))

    casia_root = repo_root / "image_datasets" / "datasets" / "casia-dataset"
    for name in ("CASIA1", "CASIA2"):
        primary = casia_root / name
        alt = casia_root / "casia" / name
        if primary.exists():
            roots.append(DatasetSpec(f"casia_{name.lower()}", primary))
        elif alt.exists():
            roots.append(DatasetSpec(f"casia_{name.lower()}", alt))

    photo_of_photo_root = (
        repo_root / "image_datasets" / "synthetic" / "photo_of_photo" / "v1"
    )
    if photo_of_photo_root.exists():
        roots.append(DatasetSpec("photo_of_photo_v1", photo_of_photo_root))

    return roots


def _workflow_for_dataset(dataset_id: str) -> str:
    if dataset_id.startswith("cashbowman"):
        return "ai_generated"
    if dataset_id.startswith("casia_"):
        return "ai_edited"
    if dataset_id.startswith("photo_of_photo"):
        return "photo_of_photo"
    return os.environ.get("WORKFLOW_ID", "ai_generated")


def _dataset_label(path: Path) -> LabelRule:
    lower = str(path).lower()
    sep = os.sep

    if f"{sep}aiartdata{sep}" in lower:
        return LabelRule("positive", "folder:AiArtData")
    if f"{sep}realart{sep}" in lower:
        return LabelRule("negative", "folder:RealArt")

    if f"{sep}casia1{sep}sp{sep}" in lower:
        return LabelRule("positive", "folder:CASIA1/Sp")
    if f"{sep}casia2{sep}tp{sep}" in lower:
        return LabelRule("positive", "folder:CASIA2/Tp")
    if f"{sep}casia1{sep}au{sep}" in lower:
        return LabelRule("negative", "folder:CASIA1/Au")
    if f"{sep}casia2{sep}au{sep}" in lower:
        return LabelRule("negative", "folder:CASIA2/Au")

    if f"{sep}photo_of_photo{sep}" in lower and f"{sep}recaptured{sep}" in lower:
        return LabelRule("positive", "folder:photo_of_photo/recaptured")
    if f"{sep}photo_of_photo{sep}" in lower and f"{sep}original{sep}" in lower:
        return LabelRule("negative", "folder:photo_of_photo/original")

    return LabelRule("unknown", "no_label_match")


def _rule_label(path: Path) -> LabelRule:
    lower = str(path).lower()
    if f"{os.sep}aiartdata{os.sep}" in lower:
        return LabelRule("ai", "folder:AiArtData")
    if f"{os.sep}realart{os.sep}" in lower:
        return LabelRule("real", "folder:RealArt")
    if f"{os.sep}casia1{os.sep}sp{os.sep}" in lower:
        return LabelRule("tampered", "folder:CASIA1/Sp")
    if f"{os.sep}casia2{os.sep}tp{os.sep}" in lower:
        return LabelRule("tampered", "folder:CASIA2/Tp")
    if f"{os.sep}casia1{os.sep}au{os.sep}" in lower:
        return LabelRule("authentic", "folder:CASIA1/Au")
    if f"{os.sep}casia2{os.sep}au{os.sep}" in lower:
        return LabelRule("authentic", "folder:CASIA2/Au")
    if f"{os.sep}photo_of_photo{os.sep}" in lower and f"{os.sep}recaptured{os.sep}" in lower:
        return LabelRule("recaptured", "folder:photo_of_photo/recaptured")
    if f"{os.sep}photo_of_photo{os.sep}" in lower and f"{os.sep}original{os.sep}" in lower:
        return LabelRule("original", "folder:photo_of_photo/original")

    name = path.name.lower()
    if any(k in name for k in AI_KEYWORDS):
        return LabelRule("ai", "filename:ai_keyword")
    if any(k in name for k in REAL_KEYWORDS):
        return LabelRule("real", "filename:real_keyword")
    return LabelRule("unknown", "no_rule_match")


def _derive_prediction(decision_label: str | None) -> dict:
    if decision_label in {"likely_tampered", "suspicious"}:
        return {"label": "positive", "reason": "decision_label_risk"}
    if decision_label == "no_strong_signal":
        return {"label": "negative", "reason": "decision_label_clean"}
    return {"label": "unknown", "reason": "decision_label_unknown"}


def _collect_regions(rule_report: dict) -> list[dict]:
    regions: list[dict] = []
    for hit in rule_report.get("triggered_rules", []):
        hit_regions = hit.get("regions") or []
        for region in hit_regions:
            regions.append({"rule_id": hit.get("rule_id"), **region})
    return regions


def _percentile(values: list[float], pct: float) -> float | None:
    if not values:
        return None
    values_sorted = sorted(values)
    idx = int(round((pct / 100.0) * (len(values_sorted) - 1)))
    idx = max(0, min(idx, len(values_sorted) - 1))
    return float(values_sorted[idx])


def _summary_stats(values: list[float]) -> dict:
    if not values:
        return {"count": 0}
    return {
        "count": len(values),
        "min": min(values),
        "p50": _percentile(values, 50),
        "p90": _percentile(values, 90),
        "p95": _percentile(values, 95),
        "p99": _percentile(values, 99),
        "max": max(values),
    }


def _bool_stats(values: list[bool | None]) -> dict:
    total = len(values)
    if total == 0:
        return {"count": 0, "true": 0, "false": 0, "missing": 0}
    true_count = sum(1 for v in values if v is True)
    false_count = sum(1 for v in values if v is False)
    missing = total - true_count - false_count
    return {
        "count": total,
        "true": true_count,
        "false": false_count,
        "missing": missing,
    }


def _new_confusion() -> dict:
    return {
        "tp": 0,
        "fp": 0,
        "tn": 0,
        "fn": 0,
        "unknown_label": 0,
        "unknown_prediction": 0,
    }


def _update_confusion(confusion: dict, *, label: str, prediction: str) -> None:
    if label == "unknown":
        confusion["unknown_label"] += 1
        return
    if prediction == "unknown":
        confusion["unknown_prediction"] += 1
        return
    if prediction == "positive" and label == "positive":
        confusion["tp"] += 1
    elif prediction == "positive" and label == "negative":
        confusion["fp"] += 1
    elif prediction == "negative" and label == "negative":
        confusion["tn"] += 1
    elif prediction == "negative" and label == "positive":
        confusion["fn"] += 1


def _confusion_metrics(confusion: dict) -> dict:
    tp = confusion["tp"]
    fp = confusion["fp"]
    tn = confusion["tn"]
    fn = confusion["fn"]
    total = tp + fp + tn + fn
    accuracy = (tp + tn) / total if total else None
    precision = tp / (tp + fp) if (tp + fp) else None
    recall = tp / (tp + fn) if (tp + fn) else None
    f1 = None
    if precision is not None and recall is not None and (precision + recall) > 0:
        f1 = 2 * precision * recall / (precision + recall)
    return {
        "total_comparable": total,
        "accuracy": round(accuracy, 4) if accuracy is not None else None,
        "precision": round(precision, 4) if precision is not None else None,
        "recall": round(recall, 4) if recall is not None else None,
        "f1": round(f1, 4) if f1 is not None else None,
    }


def _threshold_sweep(samples: list[tuple[float, str]], thresholds: list[float]) -> list[dict]:
    results = []
    for threshold in thresholds:
        confusion = _new_confusion()
        for score, label in samples:
            prediction = "positive" if score >= threshold else "negative"
            _update_confusion(confusion, label=label, prediction=prediction)
        results.append(
            {
                "threshold": threshold,
                "confusion": confusion,
                "metrics": _confusion_metrics(confusion),
            }
        )
    return results


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Scan labeled datasets and compute TP/FP/TN/FN.")
    parser.add_argument(
        "--datasets",
        type=str,
        default="",
        help="Comma-separated dataset IDs to scan (default: all discovered).",
    )
    parser.add_argument(
        "--max-images",
        type=int,
        default=0,
        help="Limit images per dataset (0 = no limit).",
    )
    parser.add_argument(
        "--max-per-label",
        type=int,
        default=0,
        help="Limit images per label bucket (positive/negative/unknown).",
    )
    parser.add_argument(
        "--skip-pipeline",
        action="store_true",
        help="Skip image pipeline execution (faster, avoids base64 artifacts).",
    )
    parser.add_argument(
        "--summary-only",
        action="store_true",
        help="Do not include per-image items in the output report.",
    )
    parser.add_argument(
        "--sweep-thresholds",
        action="store_true",
        help="Compute confusion metrics across a range of decision thresholds.",
    )
    return parser.parse_args()


def _scan_dataset(
    *,
    dataset: DatasetSpec,
    cfg_store,
    run_pipeline: bool,
    max_images: int | None,
    max_per_label: int | None,
    include_items: bool,
    workflow_id: str,
    sweep_thresholds: bool,
) -> dict:
    from backend.api.features._04_image_pipeline._20_pipeline import (  # noqa: PLC0415
        run_image_pipeline,
    )
    from backend.domain.pipeline._00_run import run_analysis_pipeline  # noqa: PLC0415

    cfg = cfg_store.get(tenant_id="dev", workflow_id=workflow_id)
    cfg_version = cfg_store.version(tenant_id="dev", workflow_id=workflow_id)

    items = [] if include_items else None
    errors: list[dict] = []
    label_counts = {"positive": 0, "negative": 0, "unknown": 0}
    decision_label_counts: dict[str, int] = {}
    derived_counts = {"positive": 0, "negative": 0, "unknown": 0}
    confusion = _new_confusion()
    total_regions = 0
    score_samples: list[tuple[float, str]] = []
    risk_scores: dict[str, list[float]] = {"positive": [], "negative": [], "unknown": []}
    evidence_grades: dict[str, dict[str, int]] = {"positive": {}, "negative": {}, "unknown": {}}
    rule_hit_counts: dict[str, dict[str, int]] = {"positive": {}, "negative": {}, "unknown": {}}
    signal_samples: dict[str, dict[str, list[float]]] = {
        "positive": {
            "clone_duplicate_ratio": [],
            "hidden_pixels_ratio": [],
            "transparent_pixels_ratio": [],
            "thumbnail_diff_mean": [],
        },
        "negative": {
            "clone_duplicate_ratio": [],
            "hidden_pixels_ratio": [],
            "transparent_pixels_ratio": [],
            "thumbnail_diff_mean": [],
        },
        "unknown": {
            "clone_duplicate_ratio": [],
            "hidden_pixels_ratio": [],
            "transparent_pixels_ratio": [],
            "thumbnail_diff_mean": [],
        },
    }
    signal_bools: dict[str, dict[str, list[bool | None]]] = {
        "positive": {"c2pa_present": [], "exif_gps_present": []},
        "negative": {"c2pa_present": [], "exif_gps_present": []},
        "unknown": {"c2pa_present": [], "exif_gps_present": []},
    }

    paths = list(_iter_images(dataset.root))
    if max_per_label:
        rng = random.Random(42)
        buckets: dict[str, list[Path]] = {"positive": [], "negative": [], "unknown": []}
        for path in paths:
            label = _dataset_label(path).label
            buckets.setdefault(label, []).append(path)
        selected: list[Path] = []
        for label, bucket in buckets.items():
            rng.shuffle(bucket)
            selected.extend(bucket[:max_per_label])
        paths = selected

    processed = 0
    for idx, img_path in enumerate(paths, start=1):
        if max_images and idx > max_images:
            break
        processed = idx
        rel_path = img_path.relative_to(dataset.root).as_posix()
        size_bytes = img_path.stat().st_size
        label_rule = _dataset_label(img_path)
        rule_hint = _rule_label(img_path)
        label_counts[label_rule.label] = label_counts.get(label_rule.label, 0) + 1

        try:
            image_bytes = img_path.read_bytes()
        except Exception as exc:  # noqa: BLE001
            errors.append(
                {
                    "rel_path": rel_path,
                    "error": f"read_failed: {exc}",
                }
            )
            continue

        content_type, _ = mimetypes.guess_type(img_path.name)
        pipeline_result = None
        analysis_result = None
        pipeline_error = None
        analysis_error = None

        if run_pipeline:
            try:
                pipeline_result = run_image_pipeline(
                    image_bytes=image_bytes,
                    filename=img_path.name,
                    content_type=content_type,
                )
            except Exception as exc:  # noqa: BLE001
                pipeline_error = f"pipeline_failed: {exc}"

        try:
            analysis_result = run_analysis_pipeline(
                image_bytes=image_bytes,
                config_version=cfg_version,
                config=cfg,
                workflow_id=workflow_id,
            )
        except Exception as exc:  # noqa: BLE001
            analysis_error = f"analysis_failed: {exc}"

        decision = None
        rule_report = {}
        if analysis_result:
            decision = analysis_result.get("decision")
            rule_report = analysis_result.get("rules", {})
            signals = analysis_result.get("signals") or {}
            for key in ("clone_duplicate_ratio", "hidden_pixels_ratio", "transparent_pixels_ratio", "thumbnail_diff_mean"):
                val = signals.get(key)
                if isinstance(val, (int, float)):
                    signal_samples[label_rule.label][key].append(float(val))
            for key in ("c2pa_present", "exif_gps_present"):
                val = signals.get(key)
                signal_bools[label_rule.label][key].append(val if isinstance(val, bool) else None)

        decision_label = decision.get("label") if isinstance(decision, dict) else None
        decision_label_counts[decision_label or "unknown"] = (
            decision_label_counts.get(decision_label or "unknown", 0) + 1
        )
        if isinstance(decision, dict):
            score = decision.get("risk_score")
            grade = decision.get("evidence_grade")
            if isinstance(score, (int, float)):
                risk_scores[label_rule.label].append(float(score))
                if label_rule.label in {"positive", "negative"}:
                    score_samples.append((float(score), label_rule.label))
            if isinstance(grade, str):
                grades = evidence_grades[label_rule.label]
                grades[grade] = grades.get(grade, 0) + 1

        derived = _derive_prediction(decision_label)
        derived_counts[derived["label"]] = derived_counts.get(derived["label"], 0) + 1
        _update_confusion(confusion, label=label_rule.label, prediction=derived["label"])

        regions = _collect_regions(rule_report)
        total_regions += len(regions)
        for hit in rule_report.get("triggered_rules", []):
            rule_id = hit.get("rule_id")
            if isinstance(rule_id, str):
                bucket = rule_hit_counts[label_rule.label]
                bucket[rule_id] = bucket.get(rule_id, 0) + 1

        if include_items and items is not None:
            items.append(
                {
                    "dataset_id": dataset.dataset_id,
                    "id": rel_path.replace("/", "_"),
                    "rel_path": rel_path,
                    "abs_path": str(img_path),
                    "dataset_label": label_rule.label,
                    "dataset_label_reason": label_rule.reason,
                    "dataset_rule_hint": {"label": rule_hint.label, "reason": rule_hint.reason},
                    "size_bytes": size_bytes,
                    "ext": img_path.suffix.lower(),
                    "content_type": content_type,
                    "pipeline_result": pipeline_result,
                    "pipeline_error": pipeline_error,
                    "analysis_result": analysis_result,
                    "analysis_error": analysis_error,
                    "signals": analysis_result.get("signals") if analysis_result else None,
                    "decision_label": decision_label,
                    "derived_prediction": derived,
                    "localization": {
                        "available": bool(regions),
                        "regions": regions,
                        "note": "No localization rules implemented yet; regions will appear when rules emit them.",
                    },
                }
            )

        if idx % 100 == 0:
            print(f"[{dataset.dataset_id}] Processed {idx} images...")

    positive_stats = _summary_stats(risk_scores["positive"])
    negative_stats = _summary_stats(risk_scores["negative"])
    unknown_stats = _summary_stats(risk_scores["unknown"])

    review_threshold = negative_stats.get("p95") if negative_stats.get("p95") is not None else None
    block_threshold = negative_stats.get("p99") if negative_stats.get("p99") is not None else None

    def _rate_above(values: list[float], threshold: float | None) -> float | None:
        if threshold is None or not values:
            return None
        return round(sum(1 for v in values if v >= threshold) / len(values), 4)

    threshold_sweep = None
    if sweep_thresholds and score_samples:
        thresholds = [round(i / 20, 2) for i in range(1, 20)]
        threshold_sweep = _threshold_sweep(score_samples, thresholds)

    return {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "dataset_id": dataset.dataset_id,
        "dataset_root": str(dataset.root),
        "total_images": processed,
        "max_images": max_images,
        "pipeline_executed": run_pipeline,
        "items_included": include_items,
        "workflow_id": workflow_id,
        "dataset_label_counts": label_counts,
        "decision_label_counts": decision_label_counts,
        "derived_prediction_counts": derived_counts,
        "confusion": confusion,
        "confusion_metrics": _confusion_metrics(confusion),
        "threshold_sweep": threshold_sweep,
        "localization_region_count": total_regions,
        "risk_score_stats": {
            "positive": positive_stats,
            "negative": negative_stats,
            "unknown": unknown_stats,
        },
        "signal_stats": {
            label: {key: _summary_stats(vals) for key, vals in signal_samples[label].items()}
            for label in ("positive", "negative", "unknown")
        },
        "signal_bool_stats": {
            label: {key: _bool_stats(vals) for key, vals in signal_bools[label].items()}
            for label in ("positive", "negative", "unknown")
        },
        "evidence_grades": evidence_grades,
        "rule_hit_counts": {
            "negative": dict(sorted(rule_hit_counts["negative"].items(), key=lambda kv: kv[1], reverse=True)[:20]),
            "positive": dict(sorted(rule_hit_counts["positive"].items(), key=lambda kv: kv[1], reverse=True)[:20]),
        },
        "current_config_thresholds": {
            "review_threshold": cfg.review_threshold,
            "block_threshold": cfg.block_threshold,
            "negative_rate_above_review": _rate_above(risk_scores["negative"], cfg.review_threshold),
            "positive_rate_above_review": _rate_above(risk_scores["positive"], cfg.review_threshold),
            "negative_rate_above_block": _rate_above(risk_scores["negative"], cfg.block_threshold),
            "positive_rate_above_block": _rate_above(risk_scores["positive"], cfg.block_threshold),
        },
        "threshold_recommendations": {
            "review_threshold_p95_negative": review_threshold,
            "block_threshold_p99_negative": block_threshold,
            "negative_rate_above_review": _rate_above(risk_scores["negative"], review_threshold),
            "positive_rate_above_review": _rate_above(risk_scores["positive"], review_threshold),
            "negative_rate_above_block": _rate_above(risk_scores["negative"], block_threshold),
            "positive_rate_above_block": _rate_above(risk_scores["positive"], block_threshold),
        },
        "errors": errors,
        "items": items,
    }


def main() -> None:
    repo_root = Path(__file__).resolve().parent
    args = _parse_args()
    dataset_roots = _discover_dataset_roots(repo_root)
    if not dataset_roots:
        raise SystemExit("No labeled dataset roots found under image_datasets.")

    if args.datasets:
        allow = {d.strip() for d in args.datasets.split(",") if d.strip()}
        dataset_roots = [d for d in dataset_roots if d.dataset_id in allow]
        if not dataset_roots:
            raise SystemExit(f"No dataset roots match: {sorted(allow)}")

    sys.path.insert(0, str(repo_root / "order_scoped"))
    from backend.domain.config._10_store import InMemoryConfigStore  # noqa: PLC0415

    output_dir = repo_root / "image_datasets" / "outputs"
    output_dir.mkdir(parents=True, exist_ok=True)
    output_path = output_dir / "labeled_dataset_report.json"

    cfg_store = InMemoryConfigStore()

    datasets = []
    overall_confusion = _new_confusion()
    for dataset in dataset_roots:
        workflow_id = _workflow_for_dataset(dataset.dataset_id)
        print(f"Scanning {dataset.dataset_id} ({dataset.root})")
        report = _scan_dataset(
            dataset=dataset,
            cfg_store=cfg_store,
            run_pipeline=not args.skip_pipeline,
            max_images=args.max_images or None,
            max_per_label=args.max_per_label or None,
            include_items=not args.summary_only,
            workflow_id=workflow_id,
            sweep_thresholds=args.sweep_thresholds,
        )
        datasets.append(report)

        for key in ("tp", "fp", "tn", "fn", "unknown_label", "unknown_prediction"):
            overall_confusion[key] += report["confusion"].get(key, 0)

    output = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "dataset_count": len(datasets),
        "datasets_filter": args.datasets,
        "max_images": args.max_images,
        "pipeline_executed": not args.skip_pipeline,
        "summary_only": args.summary_only,
        "sweep_thresholds": args.sweep_thresholds,
        "datasets": datasets,
        "overall_confusion": overall_confusion,
        "overall_confusion_metrics": _confusion_metrics(overall_confusion),
    }

    with output_path.open("w", encoding="utf-8") as f:
        json.dump(output, f, indent=2)

    print(f"Wrote report: {output_path}")


if __name__ == "__main__":
    main()
