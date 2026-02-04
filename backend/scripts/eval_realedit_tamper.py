"""Evaluate tamper detection on RealEdit (HuggingFace) URL CSVs."""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import os
import sys
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterable
from urllib.parse import urlparse, parse_qs, urlencode, urlunparse

import httpx

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DATASET_ROOT = REPO_ROOT / "kpaiphoto" / "image_datasets" / "huggingface" / "edited"

sys.path.insert(0, str(REPO_ROOT))

from backend.domain.localization._00_localize import localize_suspects  # noqa: E402
from backend.domain.images._20_pil_decode import decode_image  # noqa: E402
from backend.domain.signals._00_extract import extract_signals  # noqa: E402
from backend.domain.tamper_detection._50_run import run_tamper_detection  # noqa: E402


@dataclass(frozen=True)
class PairSpec:
    input_name: str
    input_url: str
    edited_name: str
    edited_url: str
    split: str


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Evaluate tamper detection on RealEdit CSV splits.")
    parser.add_argument("--dataset-root", type=str, default=str(DEFAULT_DATASET_ROOT))
    parser.add_argument("--split", type=str, default="test", choices=["test", "train", "val"])
    parser.add_argument("--max-pairs", type=int, default=200, help="Max input/edited pairs (0 = all).")
    parser.add_argument("--edited-per-input", type=int, default=1, help="How many edited URLs per input (train/val).")
    parser.add_argument("--cache-dir", type=str, default="", help="Cache directory for downloads.")
    parser.add_argument("--timeout", type=float, default=10.0)
    parser.add_argument("--max-bytes", type=int, default=20 * 1024 * 1024)
    parser.add_argument("--user-agent", type=str, default="kbio-realit-eval/1.0")
    parser.add_argument("--output", type=str, default="", help="Output JSON path.")
    parser.add_argument("--include-items", action="store_true")
    return parser.parse_args()


def _csv_for_split(dataset_root: Path, split: str) -> Path:
    if split == "test":
        return dataset_root / "RealEdit_test_split_urls.csv"
    return dataset_root / "RealEdit_train_split_urls.csv"


def _iter_pairs(csv_path: Path, split: str, edited_per_input: int) -> Iterable[PairSpec]:
    with csv_path.open("r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            row_split = (row.get("split") or "").strip().lower()
            if split != "test" and row_split and row_split != split:
                continue
            input_url = (row.get("input_url") or "").strip()
            input_name = (row.get("input_image_name") or "").strip() or _name_from_url(input_url)
            if not input_url:
                continue

            edited_urls = []
            if split == "test":
                edited_urls.append((row.get("edited_image_1_url") or "").strip())
                edited_names = [(row.get("edited_image_1_name") or "").strip()]
            else:
                edited_names = []
                for idx in range(1, 6):
                    url = (row.get(f"edited_image_{idx}_url") or "").strip()
                    if url:
                        edited_urls.append(url)
                        edited_names.append((row.get(f"edited_image_{idx}_name") or "").strip())

            if edited_per_input > 0:
                edited_urls = edited_urls[:edited_per_input]
                edited_names = edited_names[:edited_per_input]

            for url, name in zip(edited_urls, edited_names):
                if not url:
                    continue
                yield PairSpec(
                    input_name=input_name,
                    input_url=input_url,
                    edited_name=name or _name_from_url(url),
                    edited_url=url,
                    split=split,
                )


def _name_from_url(url: str) -> str:
    if not url:
        return ""
    parsed = urlparse(url)
    name = Path(parsed.path).name
    return name


def _normalize_url(url: str) -> str:
    if "dropbox.com" in url:
        parsed = urlparse(url)
        query = parse_qs(parsed.query)
        if query.get("dl") != ["1"]:
            query["dl"] = ["1"]
        parsed = parsed._replace(query=urlencode(query, doseq=True))
        return urlunparse(parsed)
    return url


def _download_image(
    *,
    client: httpx.Client,
    url: str,
    dest_path: Path,
    timeout: float,
    max_bytes: int,
) -> dict:
    url = _normalize_url(url)
    if dest_path.exists():
        return {"status": "cached", "path": str(dest_path)}
    try:
        resp = client.get(url, follow_redirects=True, timeout=timeout)
    except Exception as exc:  # noqa: BLE001
        return {"status": "error", "error": f"request_failed: {exc}"}

    if resp.status_code >= 400:
        return {"status": "error", "error": f"http_{resp.status_code}"}

    content = resp.content
    if not content:
        return {"status": "error", "error": "empty_response"}
    if len(content) > max_bytes:
        return {"status": "error", "error": "response_too_large"}

    dest_path.parent.mkdir(parents=True, exist_ok=True)
    dest_path.write_bytes(content)
    return {"status": "ok", "path": str(dest_path)}


def _safe_filename(name: str, url: str) -> str:
    suffix = Path(name).suffix or Path(urlparse(url).path).suffix
    if not suffix:
        suffix = ".jpg"
    base = Path(name).stem if name else ""
    if not base:
        base = hashlib.sha256(url.encode("utf-8")).hexdigest()[:16]
    safe = "".join(ch for ch in base if ch.isalnum() or ch in {"_", "-"})
    if not safe:
        safe = hashlib.sha256(url.encode("utf-8")).hexdigest()[:16]
    return safe + suffix


def _new_confusion() -> dict:
    return {"tp": 0, "fp": 0, "tn": 0, "fn": 0, "unknown": 0}


def _update_confusion(confusion: dict, *, label: str, pred: str) -> None:
    if pred == "unknown":
        confusion["unknown"] += 1
        return
    if label == "positive" and pred == "positive":
        confusion["tp"] += 1
    elif label == "negative" and pred == "positive":
        confusion["fp"] += 1
    elif label == "negative" and pred == "negative":
        confusion["tn"] += 1
    elif label == "positive" and pred == "negative":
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
    coverage = total / (total + confusion["unknown"]) if (total + confusion["unknown"]) else None
    fpr = fp / (fp + tn) if (fp + tn) else None
    return {
        "decidable": total,
        "unknown": confusion["unknown"],
        "coverage": round(coverage, 4) if coverage is not None else None,
        "accuracy": round(accuracy, 4) if accuracy is not None else None,
        "precision": round(precision, 4) if precision is not None else None,
        "recall": round(recall, 4) if recall is not None else None,
        "f1": round(f1, 4) if f1 is not None else None,
        "false_positive_rate": round(fpr, 4) if fpr is not None else None,
    }


def _predict_label(tamper: dict | None) -> str:
    if not tamper:
        return "unknown"
    label = tamper.get("label")
    if label in {"tamper_high", "tamper_medium"}:
        return "positive"
    if label == "clean_likely":
        return "negative"
    return "unknown"


def _run_detection(image_bytes: bytes) -> dict:
    signals = extract_signals(image_bytes=image_bytes)
    localization = localize_suspects(image_bytes=image_bytes)
    tamper = run_tamper_detection(image_bytes=image_bytes, signals=signals, localization=localization)
    pred = _predict_label(tamper)
    return {
        "tamper": tamper,
        "prediction": pred,
    }


def main() -> None:
    args = _parse_args()
    dataset_root = Path(args.dataset_root)
    csv_path = _csv_for_split(dataset_root, args.split)
    if not csv_path.exists():
        raise SystemExit(f"CSV not found: {csv_path}")

    cache_dir = Path(args.cache_dir) if args.cache_dir else dataset_root / "cache"
    output_path = Path(args.output) if args.output else dataset_root / f"realedit_eval_{args.split}.json"

    pairs = list(_iter_pairs(csv_path, args.split, args.edited_per_input))
    if args.max_pairs and args.max_pairs > 0:
        pairs = pairs[: args.max_pairs]

    client = httpx.Client(headers={"User-Agent": args.user_agent})

    confusion = _new_confusion()
    download_errors: list[dict] = []
    items = [] if args.include_items else None

    total = 0
    for idx, pair in enumerate(pairs, start=1):
        total += 1
        input_path = cache_dir / "original" / _safe_filename(pair.input_name, pair.input_url)
        edited_path = cache_dir / "edited" / _safe_filename(pair.edited_name, pair.edited_url)

        input_dl = _download_image(
            client=client,
            url=pair.input_url,
            dest_path=input_path,
            timeout=args.timeout,
            max_bytes=args.max_bytes,
        )
        if input_dl["status"] not in {"ok", "cached"}:
            download_errors.append({"pair": pair.__dict__, "which": "input", **input_dl})
            continue

        edited_dl = _download_image(
            client=client,
            url=pair.edited_url,
            dest_path=edited_path,
            timeout=args.timeout,
            max_bytes=args.max_bytes,
        )
        if edited_dl["status"] not in {"ok", "cached"}:
            download_errors.append({"pair": pair.__dict__, "which": "edited", **edited_dl})
            continue

        try:
            input_bytes = input_path.read_bytes()
            edited_bytes = edited_path.read_bytes()
        except Exception as exc:  # noqa: BLE001
            download_errors.append({"pair": pair.__dict__, "which": "read", "error": f"read_failed: {exc}"})
            continue
        if decode_image(image_bytes=input_bytes).image is None:
            download_errors.append({"pair": pair.__dict__, "which": "input", "error": "decode_failed"})
            continue
        if decode_image(image_bytes=edited_bytes).image is None:
            download_errors.append({"pair": pair.__dict__, "which": "edited", "error": "decode_failed"})
            continue

        input_result = _run_detection(input_bytes)
        edited_result = _run_detection(edited_bytes)

        _update_confusion(confusion, label="negative", pred=input_result["prediction"])
        _update_confusion(confusion, label="positive", pred=edited_result["prediction"])

        if items is not None:
            items.append(
                {
                    "pair": pair.__dict__,
                    "input": {"path": str(input_path), **input_result},
                    "edited": {"path": str(edited_path), **edited_result},
                }
            )

        if idx % 50 == 0:
            print(f"Processed {idx} pairs...")

    client.close()

    output = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "dataset_root": str(dataset_root),
        "csv_path": str(csv_path),
        "split": args.split,
        "max_pairs": args.max_pairs,
        "edited_per_input": args.edited_per_input,
        "total_pairs": len(pairs),
        "processed_pairs": total,
        "metrics": _confusion_metrics(confusion),
        "confusion": confusion,
        "download_errors": download_errors[:200],
        "download_error_count": len(download_errors),
        "items": items,
    }

    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(json.dumps(output, indent=2), encoding="utf-8")
    print(f"Wrote report: {output_path}")


if __name__ == "__main__":
    main()
