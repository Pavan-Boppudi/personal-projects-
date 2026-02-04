"""Train the ai_generated model on the deepfake face dataset."""

from __future__ import annotations

import argparse
import json
import random
from pathlib import Path
from typing import Iterable

import joblib
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, precision_recall_fscore_support
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.ensemble import RandomForestClassifier

from backend.domain.models import _20_infer as infer
from backend.domain.rules_engine._00_engine import evaluate_rules
from backend.domain.signals._00_extract import extract_signals

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp", ".tif", ".tiff"}

DEFAULT_FAKE_DIR = Path(
    "/Users/sri/Documents/Kreesalis/kbio-v2/kpaiphoto/image_datasets/datasets/"
    "kshitizbhargava/deepfake-face-images/versions/1/Final Dataset/Fake"
)
DEFAULT_REAL_DIR = Path(
    "/Users/sri/Documents/Kreesalis/kbio-v2/kpaiphoto/image_datasets/datasets/"
    "kshitizbhargava/deepfake-face-images/versions/1/Final Dataset/Real"
)
DEFAULT_OUTPUT = Path(
    "/Users/sri/Documents/Kreesalis/kbio-v2/backend/domain/models/artifacts/ai_generated.joblib"
)
DEFAULT_REPORT = Path("/Users/sri/Documents/Kreesalis/kbio-v2/logs/ai_generated_train_report.json")


def _iter_images(root: Path) -> Iterable[Path]:
    for path in root.rglob("*"):
        if path.is_file() and path.suffix.lower() in IMAGE_EXTS:
            yield path


def _load_feature_names() -> list[str]:
    bundle = infer._load_bundle("ai_generated")
    if bundle is None:
        raise SystemExit("ai_generated.joblib not found or invalid")
    return bundle.feature_names


def _build_features(image_bytes: bytes, feature_names: list[str]) -> list[float] | None:
    signals = extract_signals(image_bytes=image_bytes)
    _, rule_report = evaluate_rules(signals=signals, overrides={})
    return infer._build_features(signals=signals, rule_report=rule_report, feature_names=feature_names)


def _collect_samples(paths: list[Path], label: int, feature_names: list[str]) -> tuple[list[list[float]], list[int]]:
    X: list[list[float]] = []
    y: list[int] = []
    for idx, path in enumerate(paths, start=1):
        try:
            image_bytes = path.read_bytes()
        except Exception:
            continue
        features = _build_features(image_bytes, feature_names)
        if features is None:
            continue
        X.append(features)
        y.append(label)
        if idx % 500 == 0:
            print(f"  processed {idx} images in {path.parent}")
    return X, y


def _stats_thresholds(scores_real: np.ndarray) -> dict:
    if scores_real.size == 0:
        return {}
    return {
        "review_threshold_p95_real": float(np.percentile(scores_real, 95)),
        "block_threshold_p99_real": float(np.percentile(scores_real, 99)),
    }


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Train ai_generated model on deepfake dataset.")
    parser.add_argument("--fake-dir", type=Path, default=DEFAULT_FAKE_DIR)
    parser.add_argument("--real-dir", type=Path, default=DEFAULT_REAL_DIR)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--report", type=Path, default=DEFAULT_REPORT)
    parser.add_argument("--max-images", type=int, default=0)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--model", type=str, choices=["logistic", "rf"], default="logistic")
    parser.add_argument("--rf-estimators", type=int, default=300)
    parser.add_argument("--rf-min-leaf", type=int, default=2)
    return parser.parse_args()


def main() -> None:
    args = _parse_args()
    feature_names = _load_feature_names()

    fake_paths = list(_iter_images(args.fake_dir))
    real_paths = list(_iter_images(args.real_dir))

    rng = random.Random(args.seed)
    rng.shuffle(fake_paths)
    rng.shuffle(real_paths)

    if args.max_images:
        fake_paths = fake_paths[: args.max_images]
        real_paths = real_paths[: args.max_images]

    print(f"Fake images: {len(fake_paths)}")
    print(f"Real images: {len(real_paths)}")

    X_fake, y_fake = _collect_samples(fake_paths, 1, feature_names)
    X_real, y_real = _collect_samples(real_paths, 0, feature_names)

    X = np.array(X_fake + X_real, dtype="float32")
    y = np.array(y_fake + y_real, dtype="int64")

    if X.size == 0:
        raise SystemExit("No samples collected.")

    X_train, X_val, y_train, y_val = train_test_split(
        X, y, test_size=0.2, random_state=args.seed, stratify=y
    )

    if args.model == "rf":
        model = RandomForestClassifier(
            n_estimators=args.rf_estimators,
            min_samples_leaf=args.rf_min_leaf,
            n_jobs=-1,
            class_weight="balanced",
            random_state=args.seed,
        )
    else:
        model = make_pipeline(
            StandardScaler(),
            LogisticRegression(max_iter=400, class_weight="balanced"),
        )
    model.fit(X_train, y_train)

    probs = model.predict_proba(X_val)[:, 1]
    preds = (probs >= 0.5).astype(int)

    accuracy = float(accuracy_score(y_val, preds))
    precision, recall, f1, _ = precision_recall_fscore_support(
        y_val, preds, average="binary", zero_division=0
    )

    real_scores = probs[y_val == 0]
    thresholds = _stats_thresholds(real_scores)

    report = {
        "samples": {"total": int(len(y)), "train": int(len(y_train)), "val": int(len(y_val))},
        "model": {
            "type": args.model,
            "rf_estimators": args.rf_estimators if args.model == "rf" else None,
            "rf_min_leaf": args.rf_min_leaf if args.model == "rf" else None,
        },
        "metrics": {
            "accuracy": round(accuracy, 4),
            "precision": round(float(precision), 4),
            "recall": round(float(recall), 4),
            "f1": round(float(f1), 4),
        },
        "thresholds": thresholds,
    }

    args.report.parent.mkdir(parents=True, exist_ok=True)
    args.report.write_text(json.dumps(report, indent=2))

    args.output.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump({"model": model, "feature_names": feature_names}, args.output)

    print("Training complete.")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
