#!/usr/bin/env python3
"""Calibrate mouse anomaly and drift thresholds from SQLite data."""

from __future__ import annotations

import argparse
import json
import math
import sqlite3
from collections import defaultdict
from pathlib import Path
from typing import Iterable

import sys

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend.api.core._30_mouse_vectorization import (
    cosine_distance,
    unpack_vector,
)


ANOMALY_METRICS = {
    "jerk_cv_min": ("jerk_cv", 0.05),
    "jerk_cv_max": ("jerk_cv", 0.95),
    "curvature_var_min": ("curvature_var", 0.05),
    "straightness_mean_max": ("straightness_mean", 0.95),
    "angle_repeat_ratio_max": ("angle_repeat_ratio", 0.95),
    "teleport_speed_max": ("max_speed_px_s", 0.99),
    "interval_cv_min": ("interval_cv", 0.05),
    "click_interval_cv_min": ("click_interval_cv", 0.05),
    "double_click_std_max": ("double_click_std", 0.05),
    "scroll_delta_mode_ratio_max": ("scroll_delta_mode_ratio", 0.95),
    "scroll_interval_cv_min": ("scroll_interval_cv", 0.05),
    "swipe_length_cv_min": ("swipe_length_cv", 0.05),
    "avg_velocity_cv_min": ("avg_velocity_cv", 0.05),
    "peak_avg_ratio_min": ("peak_avg_ratio_mean", 0.05),
    "duration_mode_ratio_max": ("duration_mode_ratio", 0.95),
    "path_length_mode_ratio_max": ("path_length_mode_ratio", 0.95),
    "overshoot_rate_min": ("overshoot_rate", 0.1),
    "micro_move_rate_min": ("micro_move_rate", 0.05),
    "moveless_click_ratio_max": ("click_only_ratio", 0.95),
    "gesture_repeat_count": ("gesture_repeat_max", 0.95),
    "untrusted_rate_max": ("untrusted_rate", 0.95),
    "sample_rate_max_hz": ("sample_rate_hz", 0.99),
    "gestures_per_second_max": ("gestures_per_second", 0.99),
}


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--db",
        default="backend/data/app.db",
        help="SQLite database path",
    )
    parser.add_argument(
        "--min-samples",
        type=int,
        default=200,
        help="Minimum samples required to emit a recommendation",
    )
    args = parser.parse_args()

    db_path = Path(args.db)
    if not db_path.exists():
        raise SystemExit(f"DB not found: {db_path}")

    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    try:
        anomaly_stats = calibrate_anomaly_thresholds(conn, args.min_samples)
        drift_stats = calibrate_drift_thresholds(conn, args.min_samples)
        output = {
            "anomaly_thresholds": anomaly_stats,
            "drift_thresholds": drift_stats,
        }
        print(json.dumps(output, indent=2))
    finally:
        conn.close()


def calibrate_anomaly_thresholds(conn: sqlite3.Connection, min_samples: int) -> dict:
    metrics = defaultdict(list)
    for row in conn.execute("SELECT components_json FROM mouse_bot_scores"):
        raw = row["components_json"]
        if raw is None:
            continue
        try:
            data = json.loads(raw)
        except json.JSONDecodeError:
            continue
        for _, (metric, _) in ANOMALY_METRICS.items():
            value = data.get(metric)
            if isinstance(value, (int, float)):
                metrics[metric].append(float(value))

    recommendations: dict[str, dict] = {}
    for name, (metric, quantile) in ANOMALY_METRICS.items():
        values = metrics.get(metric, [])
        if len(values) < min_samples:
            recommendations[name] = {
                "metric": metric,
                "samples": len(values),
                "recommended": None,
                "note": "insufficient_samples",
            }
            continue
        recommended = percentile(values, quantile)
        if name == "gesture_repeat_count":
            recommended = int(math.ceil(recommended))
        recommendations[name] = {
            "metric": metric,
            "samples": len(values),
            "recommended": recommended,
            "p50": percentile(values, 0.5),
            "p90": percentile(values, 0.9),
            "p95": percentile(values, 0.95),
            "p99": percentile(values, 0.99),
        }
    return recommendations


def calibrate_drift_thresholds(conn: sqlite3.Connection, min_samples: int) -> dict:
    profiles = {}
    for row in conn.execute(
        """
        SELECT id, org_id, workspace_id, user_id, profile_scope, day_type, time_bucket,
               model_version, feature_version, vector_dim, vector
        FROM mouse_vector_profiles
        """
    ):
        key = profile_key(row)
        profiles[key] = unpack_vector(row["vector"])

    distances: list[float] = []
    for row in conn.execute(
        """
        SELECT org_id, workspace_id, user_id, profile_scope, day_type, time_bucket,
               model_version, feature_version, vector_dim, vector
        FROM mouse_vectors
        """
    ):
        key = profile_key(row)
        profile = profiles.get(key)
        if profile is None:
            continue
        vector = unpack_vector(row["vector"])
        distances.append(cosine_distance(vector, profile))

    cluster_distances = [
        float(row["distance"])
        for row in conn.execute(
            "SELECT distance FROM mouse_vector_cluster_assignments"
        )
        if row["distance"] is not None
    ]

    result = {}
    result["profile_distances"] = summarize_distances(distances, min_samples)
    result["cluster_distances"] = summarize_distances(cluster_distances, min_samples)
    return result


def summarize_distances(values: Iterable[float], min_samples: int) -> dict:
    values = list(values)
    if len(values) < min_samples:
        return {"samples": len(values), "recommended": None, "note": "insufficient_samples"}
    return {
        "samples": len(values),
        "recommended": {
            "medium": percentile(values, 0.95),
            "high": percentile(values, 0.99),
        },
        "p50": percentile(values, 0.5),
        "p90": percentile(values, 0.9),
        "p95": percentile(values, 0.95),
        "p99": percentile(values, 0.99),
        "max": max(values),
    }


def profile_key(row: sqlite3.Row) -> tuple:
    return (
        row["org_id"],
        row["workspace_id"],
        row["user_id"],
        row["profile_scope"],
        row["day_type"],
        row["time_bucket"],
        row["model_version"],
        row["feature_version"],
        row["vector_dim"],
    )


def percentile(values: Iterable[float], quantile: float) -> float:
    values = sorted(values)
    if not values:
        return 0.0
    idx = int(round((len(values) - 1) * quantile))
    idx = max(0, min(len(values) - 1, idx))
    return float(values[idx])


if __name__ == "__main__":
    main()
