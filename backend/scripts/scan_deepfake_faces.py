"""Scan deepfake face dataset with the full analysis pipeline.

This writes progress to a JSON file so long runs can resume safely.
"""

from __future__ import annotations

import json
import time
from pathlib import Path
from statistics import mean

from backend.domain.pipeline._00_run import run_analysis_pipeline
from backend.domain.config._10_store import InMemoryConfigStore

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp", ".tif", ".tiff"}

FAKE_ROOT = Path(
    "/Users/sri/Documents/Kreesalis/kbio-v2/kpaiphoto/image_datasets/datasets/"
    "kshitizbhargava/deepfake-face-images/versions/1/Final Dataset/Fake"
)
REAL_ROOT = Path(
    "/Users/sri/Documents/Kreesalis/kbio-v2/kpaiphoto/image_datasets/datasets/"
    "kshitizbhargava/deepfake-face-images/versions/1/Final Dataset/Real"
)

OUTPUT_PATH = Path(
    "/Users/sri/Documents/Kreesalis/kbio-v2/logs/deepfake_face_pipeline_report.json"
)

SAVE_EVERY = 200
WORKFLOW_ID = "ai_generated"


def _iter_images(root: Path) -> list[Path]:
    return sorted(
        [path for path in root.rglob("*") if path.is_file() and path.suffix.lower() in IMAGE_EXTS],
        key=lambda p: str(p),
    )


def _stats(values: list[float]) -> dict:
    if not values:
        return {"count": 0}
    vs = sorted(values)

    def pct(p: float) -> float:
        idx = int(round((p / 100.0) * (len(vs) - 1)))
        idx = max(0, min(idx, len(vs) - 1))
        return vs[idx]

    return {
        "count": len(vs),
        "mean": round(mean(vs), 4),
        "p50": round(pct(50), 4),
        "p90": round(pct(90), 4),
        "p95": round(pct(95), 4),
        "max": round(vs[-1], 4),
        "min": round(vs[0], 4),
    }


def _load_state() -> dict:
    if OUTPUT_PATH.exists():
        try:
            return json.loads(OUTPUT_PATH.read_text())
        except json.JSONDecodeError:
            pass
    return {
        "fake": _init_bucket("fake", FAKE_ROOT),
        "real": _init_bucket("real", REAL_ROOT),
        "generated_at": None,
    }


def _init_bucket(label: str, root: Path) -> dict:
    return {
        "label": label,
        "root": str(root),
        "count": 0,
        "index": 0,
        "anomaly_labels": {"high": 0, "medium": 0, "low": 0, "missing": 0},
        "ai_detection_labels": {},
        "anomaly_scores": [],
        "decision_risk_scores": [],
        "low_anomaly_samples": [],
        "high_anomaly_samples": [],
        "elapsed_seconds": 0.0,
    }


def _save_state(state: dict) -> None:
    state["generated_at"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_PATH.write_text(json.dumps(state, indent=2))


def _scan_bucket(
    *,
    label: str,
    root: Path,
    paths: list[Path],
    state: dict,
    config,
    config_version: str,
) -> None:
    bucket = state[label]
    start_index = int(bucket.get("index", 0))
    total = len(paths)
    print(f"Scanning {label}: {total} images (starting at {start_index})")
    start_time = time.time()

    for idx in range(start_index, total):
        path = paths[idx]
        try:
            image_bytes = path.read_bytes()
        except Exception as exc:  # noqa: BLE001
            print(f"[warn] read failed {path}: {exc}")
            bucket["index"] = idx + 1
            continue

        result = run_analysis_pipeline(
            image_bytes=image_bytes,
            config_version=config_version,
            config=config,
            workflow_id=WORKFLOW_ID,
            filename=path.name,
        )
        bucket["count"] += 1

        forensics = result.get("forensics_report") or {}
        anomaly_label = forensics.get("anomaly_label")
        anomaly_score = forensics.get("anomaly_score")
        if anomaly_label in bucket["anomaly_labels"]:
            bucket["anomaly_labels"][anomaly_label] += 1
        else:
            bucket["anomaly_labels"]["missing"] += 1
        if isinstance(anomaly_score, (int, float)):
            bucket["anomaly_scores"].append(float(anomaly_score))

        decision = result.get("decision") or {}
        risk = decision.get("risk_score")
        if isinstance(risk, (int, float)):
            bucket["decision_risk_scores"].append(float(risk))

        ai_detection = result.get("ai_detection") or {}
        ai_label = ai_detection.get("label")
        if isinstance(ai_label, str):
            bucket["ai_detection_labels"][ai_label] = bucket["ai_detection_labels"].get(ai_label, 0) + 1

        if anomaly_label == "low" and len(bucket["low_anomaly_samples"]) < 5:
            bucket["low_anomaly_samples"].append(
                {
                    "path": str(path),
                    "anomaly_score": anomaly_score,
                    "ai_detection": ai_label,
                }
            )
        if anomaly_label in {"high", "medium"} and len(bucket["high_anomaly_samples"]) < 5:
            bucket["high_anomaly_samples"].append(
                {
                    "path": str(path),
                    "anomaly_score": anomaly_score,
                    "ai_detection": ai_label,
                }
            )

        bucket["index"] = idx + 1
        if bucket["index"] % SAVE_EVERY == 0:
            bucket["elapsed_seconds"] = round(bucket["elapsed_seconds"] + (time.time() - start_time), 2)
            start_time = time.time()
            _save_state(state)
            print(f"  {label}: {bucket['index']}/{total} done")

    bucket["elapsed_seconds"] = round(bucket["elapsed_seconds"] + (time.time() - start_time), 2)


def main() -> None:
    cfg_store = InMemoryConfigStore()
    config = cfg_store.get(tenant_id="dev", workflow_id=WORKFLOW_ID)
    config_version = cfg_store.version(tenant_id="dev", workflow_id=WORKFLOW_ID)

    fake_paths = _iter_images(FAKE_ROOT)
    real_paths = _iter_images(REAL_ROOT)

    state = _load_state()
    if "fake" not in state:
        state["fake"] = _init_bucket("fake", FAKE_ROOT)
    if "real" not in state:
        state["real"] = _init_bucket("real", REAL_ROOT)

    _scan_bucket(
        label="fake",
        root=FAKE_ROOT,
        paths=fake_paths,
        state=state,
        config=config,
        config_version=config_version,
    )
    _save_state(state)

    _scan_bucket(
        label="real",
        root=REAL_ROOT,
        paths=real_paths,
        state=state,
        config=config,
        config_version=config_version,
    )

    state["fake"]["anomaly_score_stats"] = _stats(state["fake"]["anomaly_scores"])
    state["fake"]["decision_risk_stats"] = _stats(state["fake"]["decision_risk_scores"])
    state["real"]["anomaly_score_stats"] = _stats(state["real"]["anomaly_scores"])
    state["real"]["decision_risk_stats"] = _stats(state["real"]["decision_risk_scores"])

    _save_state(state)
    print(f"Wrote report: {OUTPUT_PATH}")


if __name__ == "__main__":
    main()
