#!/usr/bin/env python3
"""
Scaffold an "ordered" Python backend project structure.

Key properties of the generated project:
- `backend/requirements.txt`, `backend/main.py`
- Nested router composition layer: `backend/api/api/` (as requested)
- Import-safe ordered naming: `_00_*.py`, `_01_two_words/`, ...
- Per-folder documentation: `00_code_explained.md`
- Per-folder tests: `tests/` using stdlib `unittest` (no pytest)
- Kubernetes-ready deployment manifests (incl. HPA)
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from scaffold_lib import scaffold


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description="Scaffold an ordered Python backend structure.")
    parser.add_argument("--root", default=".", help="Project root where files/folders are created.")
    parser.add_argument(
        "--backend-dir",
        default="backend",
        help="Backend folder name (default: backend).",
    )
    parser.add_argument(
        "--features",
        default="01_health_check,02_readiness_check,03_app_metrics",
        help="Comma-separated feature slugs (must be NN_two_words, e.g. 02_user_profile).",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Overwrite existing files (default: skip).",
    )
    args = parser.parse_args(argv)

    root = Path(args.root).resolve()
    features = [s.strip() for s in str(args.features).split(",") if s.strip()]
    stats = scaffold(root=root, backend_dir=args.backend_dir, features=features, force=args.force)
    print(f"✅ Wrote {stats.written} file(s), skipped {stats.skipped} existing file(s).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
