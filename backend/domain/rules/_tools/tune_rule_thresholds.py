from __future__ import annotations

import json
import math
import os
import random
import re
import sys
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterable

REPO_ROOT = Path(__file__).resolve().parents[5]
sys.path.insert(0, str(REPO_ROOT / "order_scoped"))

from backend.domain.signals._00_extract import extract_signals  # noqa: E402
from backend.domain.rules.shared import (  # noqa: E402
    aspect_ratio,
    avg_entropy,
    entropy_range,
    max_std,
    pixels_from,
)

import backend.domain.rules as rules_pkg  # noqa: E402
import importlib  # noqa: E402
import pkgutil  # noqa: E402

from backend.domain.config._00_models import WorkflowConfig  # noqa: E402
from backend.domain.rules_engine._00_engine import evaluate_rules  # noqa: E402
from backend.domain.scoring._00_decision import score_and_decide  # noqa: E402


IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp", ".tif", ".tiff"}

DATASETS = [
    {
        "name": "cashbowman_ai_vs_real",
        "root": REPO_ROOT
        / "image_datasets"
        / "datasets"
        / "cashbowman"
        / "ai-generated-images-vs-real-images"
        / "versions"
        / "1",
        "label_fn": "cashbowman",
    },
    {
        "name": "casia2",
        "root": REPO_ROOT / "image_datasets" / "datasets" / "casia-dataset" / "casia" / "CASIA2",
        "label_fn": "casia",
    },
    {
        "name": "photo_of_photo",
        "root": REPO_ROOT / "image_datasets" / "synthetic" / "photo_of_photo" / "v1",
        "label_fn": "photo_of_photo",
    },
]

PROFILE_DEFS = {
    "ai_generated": ["cashbowman_ai_vs_real"],
    "ai_edited": ["casia2"],
    "photo_of_photo": ["photo_of_photo"],
}

JPEG_RULES = {
    "JPEG_ULTRA_HIGH_QUALITY_TINY_V1",
    "JPEG_ULTRA_LOW_QUALITY_SHARP_V1",
    "NO_EXIF_HIGH_RES_JPEG_V1",
    "JPEG_BLOCKINESS_ELEVATED_V1",
    "JPEG_BLOCKINESS_STRONG_V1",
    "JPEG_QUANT_TABLE_ANOMALY_V1",
}
PNG_RULES = {"PNG_SCREENSHOT_LIKE_V1", "PNG_TEXT_AI_V1"}
WEBP_RULES = {"WEBP_HIGH_RES_NO_EXIF_V1"}


@dataclass(frozen=True)
class Sample:
    path: str
    dataset: str
    label: int
    signals: dict


def _iter_images(root: Path) -> Iterable[Path]:
    for path in root.rglob("*"):
        if path.is_file() and path.suffix.lower() in IMAGE_EXTS:
            yield path


def _label_cashbowman(path: Path) -> int:
    lower = str(path).lower()
    if f"{os.sep}aiartdata{os.sep}" in lower:
        return 1
    if f"{os.sep}realart{os.sep}" in lower:
        return 0
    return -1


def _label_casia(path: Path) -> int:
    lower = str(path).lower()
    if f"{os.sep}tp{os.sep}" in lower:
        return 1
    if f"{os.sep}au{os.sep}" in lower:
        return 0
    return -1


def _label_photo_of_photo(path: Path) -> int:
    lower = str(path).lower()
    if f"{os.sep}recaptured{os.sep}" in lower or f"{os.sep}recapture{os.sep}" in lower:
        return 1
    if f"{os.sep}original{os.sep}" in lower:
        return 0
    return -1


def _label_for(dataset_name: str, path: Path) -> int:
    if dataset_name == "cashbowman_ai_vs_real":
        return _label_cashbowman(path)
    if dataset_name == "casia2":
        return _label_casia(path)
    if dataset_name == "photo_of_photo":
        return _label_photo_of_photo(path)
    return -1


def _load_samples(profile: str) -> list[Sample]:
    samples: list[Sample] = []
    dataset_names = PROFILE_DEFS.get(profile, [])
    for dataset in DATASETS:
        if dataset["name"] not in dataset_names:
            continue
        root = dataset["root"]
        if not root.exists():
            continue
        for path in _iter_images(root):
            label = _label_for(dataset["name"], path)
            if label < 0:
                continue
            try:
                image_bytes = path.read_bytes()
            except Exception:  # noqa: BLE001
                continue
            try:
                signals = extract_signals(image_bytes=image_bytes)
            except Exception:  # noqa: BLE001
                continue
            samples.append(Sample(path=str(path), dataset=dataset["name"], label=label, signals=signals))
    max_per_dataset = int(os.environ.get("TUNE_MAX_PER_DATASET", "1200"))
    if max_per_dataset <= 0:
        return samples
    by_dataset: dict[str, list[Sample]] = {}
    for sample in samples:
        by_dataset.setdefault(sample.dataset, []).append(sample)
    capped: list[Sample] = []
    for ds, items in by_dataset.items():
        random.shuffle(items)
        capped.extend(items[:max_per_dataset])
    return capped


def _derived_stats(samples: list[Sample]) -> dict[str, list[float]]:
    stats: dict[str, list[float]] = {
        "pixels": [],
        "aspect_ratio": [],
        "avg_entropy": [],
        "entropy_range": [],
        "std_max": [],
        "compression_ratio": [],
        "jpeg_quality_estimate": [],
        "sharpness": [],
        "contrast": [],
        "edge_density": [],
        "brightness": [],
        "jpeg_blockiness": [],
        "jpeg_qtable_ratio_std": [],
    }
    for sample in samples:
        sig = sample.signals
        pixels = pixels_from(sig)
        if pixels is not None:
            stats["pixels"].append(float(pixels))
        ratio = aspect_ratio(sig)
        if ratio is not None:
            stats["aspect_ratio"].append(float(ratio))
        avg_ent = avg_entropy(sig)
        if avg_ent is not None:
            stats["avg_entropy"].append(float(avg_ent))
        ent_range = entropy_range(sig)
        if ent_range is not None:
            stats["entropy_range"].append(float(ent_range))
        std_max = max_std(sig)
        if std_max is not None:
            stats["std_max"].append(float(std_max))

        for key in (
            "compression_ratio",
            "jpeg_quality_estimate",
            "sharpness",
            "contrast",
            "edge_density",
            "brightness",
            "jpeg_blockiness",
            "jpeg_qtable_ratio_std",
        ):
            val = sig.get(key)
            if isinstance(val, (int, float)) and not math.isnan(val):
                stats[key].append(float(val))
    return stats


def _quantiles(values: list[float], pct: list[int]) -> list[float]:
    if not values:
        return []
    values_sorted = sorted(values)
    out: list[float] = []
    n = len(values_sorted)
    for p in pct:
        idx = int(round((p / 100.0) * (n - 1)))
        idx = max(0, min(idx, n - 1))
        out.append(values_sorted[idx])
    return out


def _param_candidates(rule_id: str, name: str, current: float, stats: dict[str, list[float]]) -> list[float]:
    key = None
    if "PIXEL" in name:
        key = "pixels"
    elif "RATIO_STD" in name:
        key = "jpeg_qtable_ratio_std"
    elif "QUALITY" in name:
        key = "jpeg_quality_estimate"
    elif "SHARPNESS" in name:
        key = "sharpness"
    elif "CONTRAST" in name:
        key = "contrast"
    elif "EDGE_DENSITY" in name:
        key = "edge_density"
    elif "ENTROPY" in name:
        if "RANGE" in name:
            key = "entropy_range"
        else:
            key = "avg_entropy"
    elif "BRIGHTNESS" in name:
        key = "brightness"
    elif "BLOCKINESS" in name:
        key = "jpeg_blockiness"
    elif "STD" in name:
        key = "std_max"
    elif "RATIO" in name:
        if rule_id == "SQUARE_HIGH_RES_NO_EXIF_V1":
            key = "aspect_ratio"
        else:
            key = "compression_ratio"

    candidates: list[float] = []
    if key and stats.get(key):
        candidates.extend(_quantiles(stats[key], [1, 5, 10, 25, 50, 75, 90, 95, 99]))

    # Always include the current value and a local neighborhood.
    candidates.extend(
        [
            current,
            current * 0.75,
            current * 0.9,
            current * 1.1,
            current * 1.25,
        ]
    )

    clean: list[float] = []
    for val in candidates:
        if val is None or isinstance(val, bool):
            continue
        if isinstance(val, float) and (math.isnan(val) or math.isinf(val)):
            continue
        clean.append(float(val))

    # Clamp for certain ranges.
    if "BRIGHTNESS" in name or "CONTRAST" in name:
        clean = [min(max(v, 0.0), 255.0) for v in clean]
    if "EDGE_DENSITY" in name or "RATIO" in name or "ENTROPY" in name or "BLOCKINESS" in name:
        clean = [max(v, 0.0) for v in clean]

    # Pixel thresholds should be integers.
    if "PIXEL" in name:
        clean = [float(int(round(v))) for v in clean]

    # Deduplicate with tolerance.
    clean_sorted = sorted(set(round(v, 6) for v in clean))
    return clean_sorted


def _is_applicable(rule_id: str, signals: dict) -> bool:
    container = (signals.get("container") or "").lower()
    if rule_id in JPEG_RULES:
        return container == "jpeg"
    if rule_id in PNG_RULES:
        return container == "png"
    if rule_id in WEBP_RULES:
        return container == "webp"
    return True


def _metrics(tp: int, fp: int, tn: int, fn: int) -> dict:
    total = tp + fp + tn + fn
    acc = (tp + tn) / total if total else 0.0
    precision = tp / (tp + fp) if (tp + fp) else 0.0
    recall = tp / (tp + fn) if (tp + fn) else 0.0
    f1 = (2 * precision * recall / (precision + recall)) if (precision + recall) else 0.0
    tpr = recall
    tnr = tn / (tn + fp) if (tn + fp) else 0.0
    bal = (tpr + tnr) / 2.0
    fp_rate = fp / (fp + tn) if (fp + tn) else 0.0
    fn_rate = fn / (fn + tp) if (fn + tp) else 0.0
    return {
        "total": total,
        "tp": tp,
        "fp": fp,
        "tn": tn,
        "fn": fn,
        "accuracy": round(acc, 4),
        "precision": round(precision, 4),
        "recall": round(recall, 4),
        "f1": round(f1, 4),
        "balanced_accuracy": round(bal, 4),
        "fp_rate": round(fp_rate, 4),
        "fn_rate": round(fn_rate, 4),
    }


def _score(metrics: dict) -> float:
    # Balance accuracy with explicit penalties for false positives/negatives.
    fp_weight = float(os.environ.get("TUNE_FP_WEIGHT", "0.2"))
    fn_weight = float(os.environ.get("TUNE_FN_WEIGHT", "0.2"))
    return float(
        metrics.get("balanced_accuracy", 0.0)
        - fp_weight * metrics.get("fp_rate", 0.0)
        - fn_weight * metrics.get("fn_rate", 0.0)
    )


def _split_samples(samples: list[Sample], train_ratio: float = 0.8) -> tuple[list[Sample], list[Sample]]:
    if not samples:
        return [], []
    items = list(samples)
    random.shuffle(items)
    split_idx = int(len(items) * train_ratio)
    if split_idx <= 0 or split_idx >= len(items):
        return items, []
    return items[:split_idx], items[split_idx:]


def _decision_metrics(
    samples: list[Sample],
    overrides: dict[str, dict[str, float | bool]],
    review_threshold: float,
    block_threshold: float,
) -> dict:
    tp = fp = tn = fn = 0
    for sample in samples:
        _, rule_report = evaluate_rules(signals=sample.signals, overrides=overrides)
        decision = score_and_decide(
            rule_report=rule_report,
            config=WorkflowConfig(
                review_threshold=review_threshold,
                block_threshold=block_threshold,
                rule_overrides=overrides,
            ),
        )
        label = decision.get("label")
        pred = 1 if label in {"likely_tampered", "suspicious"} else 0
        if sample.label == 1 and pred == 1:
            tp += 1
        elif sample.label == 0 and pred == 1:
            fp += 1
        elif sample.label == 0 and pred == 0:
            tn += 1
        elif sample.label == 1 and pred == 0:
            fn += 1
    return _metrics(tp, fp, tn, fn)


def _decision_base_samples(
    samples: list[Sample],
    overrides: dict[str, dict[str, float | bool]],
) -> list[dict]:
    base = []
    cfg = WorkflowConfig(review_threshold=0.5, block_threshold=0.65, rule_overrides=overrides)
    for sample in samples:
        _, rule_report = evaluate_rules(signals=sample.signals, overrides=overrides)
        decision = score_and_decide(rule_report=rule_report, config=cfg)
        base.append(
            {
                "label": sample.label,
                "risk_score": float(decision.get("risk_score", 0.0)),
                "evidence_grade": decision.get("evidence_grade"),
                "gate": decision.get("label") == "insufficient_evidence",
            }
        )
    return base


def _metrics_from_base(base: list[dict], review_threshold: float, block_threshold: float) -> dict:
    tp = fp = tn = fn = 0
    for item in base:
        if item["gate"]:
            pred = 0
        else:
            score = item["risk_score"]
            grade = item["evidence_grade"]
            if score >= block_threshold and grade == "C":
                pred = 1
            elif score >= review_threshold and grade in {"C", "D"}:
                pred = 1
            else:
                pred = 0
        label = item["label"]
        if label == 1 and pred == 1:
            tp += 1
        elif label == 0 and pred == 1:
            fp += 1
        elif label == 0 and pred == 0:
            tn += 1
        elif label == 1 and pred == 0:
            fn += 1
    return _metrics(tp, fp, tn, fn)


def _search_decision_thresholds(
    samples: list[Sample],
    overrides: dict[str, dict[str, float | bool]],
) -> dict[str, float]:
    fast = os.environ.get("TUNE_FAST_DECISION", "1") == "1"
    base = _decision_base_samples(samples, overrides) if fast else None
    grid = [round(v, 2) for v in [i / 100 for i in range(20, 91, 5)]]
    best = {"review_threshold": 0.5, "block_threshold": 0.65}
    if base is None:
        best_metrics = _decision_metrics(samples, overrides, best["review_threshold"], best["block_threshold"])
    else:
        best_metrics = _metrics_from_base(base, best["review_threshold"], best["block_threshold"])
    best_score = _score(best_metrics)

    for review in grid:
        for block in grid:
            if block < review:
                continue
            if base is None:
                metrics = _decision_metrics(samples, overrides, review, block)
            else:
                metrics = _metrics_from_base(base, review, block)
            score = _score(metrics)
            if score > best_score + 1e-6:
                best_score = score
                best = {"review_threshold": review, "block_threshold": block}
                best_metrics = metrics

    return {
        "review_threshold": best["review_threshold"],
        "block_threshold": best["block_threshold"],
        "metrics": best_metrics,
    }


def _merge_overrides(
    base: dict[str, dict[str, float]],
    disabled: set[str],
) -> dict[str, dict[str, float | bool]]:
    merged: dict[str, dict[str, float | bool]] = {}
    for rule_id, params in base.items():
        merged[rule_id] = dict(params)
    for rule_id in disabled:
        merged.setdefault(rule_id, {})
        merged[rule_id]["disabled"] = True
    return merged


def _evaluate_rule(mod, params: dict[str, float], samples: list[Sample]) -> dict:
    # Apply parameters.
    for name, value in params.items():
        setattr(mod, name, value)

    tp = fp = tn = fn = 0
    tp_d: dict[str, int] = {}
    fp_d: dict[str, int] = {}
    tn_d: dict[str, int] = {}
    fn_d: dict[str, int] = {}

    for sample in samples:
        if not _is_applicable(mod.RULE_ID, sample.signals):
            continue
        out = mod.evaluate(signals=sample.signals)
        notes = str(out.get("notes", "")).lower()
        if notes.startswith("missing") or notes.startswith("not "):
            continue
        pred = 1 if out.get("triggered") else 0
        if sample.label == 1 and pred == 1:
            tp += 1
            tp_d[sample.dataset] = tp_d.get(sample.dataset, 0) + 1
        elif sample.label == 0 and pred == 1:
            fp += 1
            fp_d[sample.dataset] = fp_d.get(sample.dataset, 0) + 1
        elif sample.label == 0 and pred == 0:
            tn += 1
            tn_d[sample.dataset] = tn_d.get(sample.dataset, 0) + 1
        elif sample.label == 1 and pred == 0:
            fn += 1
            fn_d[sample.dataset] = fn_d.get(sample.dataset, 0) + 1

    return {
        "combined": _metrics(tp, fp, tn, fn),
        "per_dataset": {
            ds: _metrics(tp_d.get(ds, 0), fp_d.get(ds, 0), tn_d.get(ds, 0), fn_d.get(ds, 0))
            for ds in {s.dataset for s in samples}
        },
    }


def _valid_params(rule_id: str, params: dict[str, float]) -> bool:
    if rule_id == "SQUARE_HIGH_RES_NO_EXIF_V1":
        if params.get("_MIN_RATIO") is not None and params.get("_MAX_RATIO") is not None:
            return params["_MIN_RATIO"] <= params["_MAX_RATIO"]
    if rule_id == "BRIGHTNESS_EXTREME_LOW_CONTRAST_V1":
        if params.get("_MIN_BRIGHTNESS") is not None and params.get("_MAX_BRIGHTNESS") is not None:
            return params["_MIN_BRIGHTNESS"] <= params["_MAX_BRIGHTNESS"]
    return True


def _format_value(name: str, value: float) -> str:
    if "PIXEL" in name:
        return str(int(round(value)))
    # Keep modest precision.
    text = f"{value:.4f}".rstrip("0").rstrip(".")
    if text == "-0":
        text = "0"
    return text


def _update_rule_file(mod, params: dict[str, float]) -> None:
    path = Path(mod.__file__)
    text = path.read_text(encoding="utf-8")
    for name, value in params.items():
        pattern = rf"^{re.escape(name)}\\s*=\\s*.*$"
        repl = f"{name} = {_format_value(name, value)}"
        text, n = re.subn(pattern, repl, text, flags=re.MULTILINE)
        if n == 0:
            raise RuntimeError(f"Failed to update {name} in {path}")
    path.write_text(text, encoding="utf-8")


def _set_params(mod, params: dict[str, float]) -> None:
    for name, value in params.items():
        setattr(mod, name, value)


def main() -> None:
    random.seed(42)
    report: dict[str, object] = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "objective": "balanced_accuracy - fp_weight*fp_rate - fn_weight*fn_rate",
        "fp_weight": float(os.environ.get("TUNE_FP_WEIGHT", "0.2")),
        "fn_weight": float(os.environ.get("TUNE_FN_WEIGHT", "0.2")),
        "profiles": {},
    }

    modules: list[dict[str, object]] = []
    for m in pkgutil.iter_modules(rules_pkg.__path__, rules_pkg.__name__ + "."):
        if not m.name.split(".")[-1].startswith("_"):
            continue
        mod = importlib.import_module(m.name + "._00_rule")
        params = {
            k: v
            for k, v in vars(mod).items()
            if k.startswith("_") and k.upper() == k and isinstance(v, (int, float))
        }
        if not params:
            continue
        modules.append(
            {
                "rule_id": mod.RULE_ID,
                "module": mod,
                "base_params": {k: float(v) for k, v in params.items()},
            }
        )

    for profile in PROFILE_DEFS:
        samples = _load_samples(profile)
        if not samples:
            continue
        train, val = _split_samples(samples)
        if not val:
            train = samples
            val = samples

        stats = _derived_stats(train)
        profile_report: dict[str, object] = {
            "sample_counts": {
                "total": len(samples),
                "per_dataset": {ds: sum(1 for s in samples if s.dataset == ds) for ds in {s.dataset for s in samples}},
            },
            "splits": {
                "train": len(train),
                "val": len(val),
            },
            "rules": {},
            "rule_overrides": {},
        }

        for info in modules:
            mod = info["module"]
            base_params = info["base_params"]
            _set_params(mod, base_params)

        for info in modules:
            mod = info["module"]
            rule_id = info["rule_id"]
            current_params = dict(info["base_params"])
            best_params = dict(current_params)
            best_metrics = _evaluate_rule(mod, best_params, val)
            best_score = _score(best_metrics["combined"])

            if os.environ.get("TUNE_SKIP_PARAM_SEARCH", "0") != "1":
                candidates = {
                    k: _param_candidates(rule_id, k, float(v), stats) for k, v in current_params.items()
                }

                # Coordinate ascent.
                for _ in range(3):
                    improved = False
                    for name, values in candidates.items():
                        local_best = best_params[name]
                        local_score = best_score
                        for cand in values:
                            trial = dict(best_params)
                            trial[name] = cand
                            if not _valid_params(rule_id, trial):
                                continue
                            metrics = _evaluate_rule(mod, trial, val)
                            score = _score(metrics["combined"])
                            if score > local_score + 1e-6:
                                local_score = score
                                local_best = cand
                                best_metrics = metrics
                                improved = True
                        best_params[name] = local_best
                        best_score = local_score
                    if not improved:
                        break

            full_metrics = _evaluate_rule(mod, best_params, samples)
            profile_report["rules"][rule_id] = {
                "module": mod.__name__,
                "current_params": current_params,
                "best_params": best_params,
                "metrics_val": best_metrics,
                "metrics_full": full_metrics,
            }
            profile_report["rule_overrides"][rule_id] = best_params

        overrides = profile_report["rule_overrides"]

        # Rule pruning candidates to reduce false positives per profile.
        precision_cutoffs = [0.2, 0.3, 0.4, 0.5, 0.6]
        min_tp_cutoffs = [0, 5, 10]
        min_recall = float(os.environ.get("TUNE_MIN_RECALL", "0.15"))
        min_enabled = int(os.environ.get("TUNE_MIN_ENABLED_RULES", "6"))
        total_rules = len(profile_report["rules"])
        best_pruned = {
            "disabled": set(),
            "decision": None,
            "score": -1.0,
        }

        for p_cut in precision_cutoffs:
            for tp_cut in min_tp_cutoffs:
                disabled: set[str] = set()
                for rule_id, meta in profile_report["rules"].items():
                    metrics_val = meta.get("metrics_val", {})
                    precision = metrics_val.get("precision", 0.0)
                    tp = metrics_val.get("tp", 0)
                    if precision < p_cut or tp < tp_cut:
                        disabled.add(rule_id)

                if total_rules - len(disabled) < min_enabled:
                    continue
                merged_overrides = _merge_overrides(overrides, disabled)
                thresholds = _search_decision_thresholds(val, merged_overrides)
                metrics_val = thresholds["metrics"]
                if metrics_val.get("recall", 0.0) < min_recall:
                    continue
                score = _score(metrics_val)
                if score > best_pruned["score"] + 1e-6:
                    best_pruned = {
                        "disabled": disabled,
                        "decision": thresholds,
                        "score": score,
                    }

        if best_pruned["decision"] is None:
            best_pruned = {
                "disabled": set(),
                "decision": _search_decision_thresholds(val, overrides),
                "score": -1.0,
            }

        final_overrides = _merge_overrides(overrides, best_pruned["disabled"])
        thresholds = best_pruned["decision"]
        full_base = _decision_base_samples(samples, final_overrides)
        full_decision_metrics = _metrics_from_base(
            full_base,
            thresholds["review_threshold"],
            thresholds["block_threshold"],
        )
        profile_report["decision_thresholds"] = {
            "review_threshold": thresholds["review_threshold"],
            "block_threshold": thresholds["block_threshold"],
            "metrics_val": thresholds["metrics"],
            "metrics_full": full_decision_metrics,
        }
        profile_report["disabled_rules"] = sorted(best_pruned["disabled"])
        profile_report["rule_overrides"] = final_overrides
        profile_report["pipeline_metrics"] = full_decision_metrics

        report["profiles"][profile] = profile_report

    out_dir = REPO_ROOT / "image_datasets" / "outputs"
    out_dir.mkdir(parents=True, exist_ok=True)
    out_path = out_dir / "threshold_profiles.json"
    out_path.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(f"Wrote tuning report: {out_path}")

    if "--apply" in sys.argv:
        config_path = REPO_ROOT / "order_scoped" / "backend" / "domain" / "config" / "threshold_profiles.json"
        config_payload = {
            "generated_at": report["generated_at"],
            "profiles": {},
        }
        for profile, data in report["profiles"].items():
            cfg = {
                "review_threshold": data["decision_thresholds"]["review_threshold"],
                "block_threshold": data["decision_thresholds"]["block_threshold"],
                "rule_overrides": data["rule_overrides"],
            }
            config_payload["profiles"][profile] = cfg
        config_path.write_text(json.dumps(config_payload, indent=2), encoding="utf-8")
        print(f"Wrote backend config: {config_path}")


if __name__ == "__main__":
    main()
