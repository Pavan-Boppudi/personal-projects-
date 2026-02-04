"""Integration test: start uvicorn and call /v1/health.

Notes:
- Uses only stdlib `unittest` (no pytest).
- Avoids mocks; it starts a real local server on an ephemeral port.
"""

from __future__ import annotations

import json
import os
import socket
import subprocess
import sys
import time
import unittest
import urllib.request
from pathlib import Path


def _free_port() -> int:
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            s.bind(("127.0.0.1", 0))
            return int(s.getsockname()[1])
    except PermissionError as e:
        raise unittest.SkipTest(f"Socket bind not permitted in this environment: {e}") from e


def _wait_for_ready(url: str, timeout_s: float = 10.0) -> None:
    deadline = time.time() + timeout_s
    last_err: Exception | None = None
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=1.0) as resp:
                if resp.status == 200:
                    return
        except Exception as e:  # noqa: BLE001 - test helper
            last_err = e
            time.sleep(0.1)
    raise RuntimeError(f"Server not ready after {timeout_s}s: {last_err}")


class TestHealthHttp(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        repo_root = Path(__file__).resolve().parents[2]
        cls.port = _free_port()
        env = os.environ.copy()
        env.setdefault("LOG_LEVEL", "WARNING")

        cls.proc = subprocess.Popen(
            [
                sys.executable,
                "-m",
                "uvicorn",
                "backend.main:app",
                "--host",
                "127.0.0.1",
                "--port",
                str(cls.port),
                "--log-level",
                "warning",
            ],
            env=env,
            cwd=repo_root,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
        )

        _wait_for_ready(f"http://127.0.0.1:{cls.port}/v1/health")

    @classmethod
    def tearDownClass(cls) -> None:
        if getattr(cls, "proc", None) is None:
            return
        cls.proc.terminate()
        try:
            cls.proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            cls.proc.kill()

    def test_health(self) -> None:
        url = f"http://127.0.0.1:{self.port}/v1/health"
        with urllib.request.urlopen(url, timeout=2.0) as resp:
            body = resp.read().decode("utf-8")
            payload = json.loads(body)

        self.assertEqual(resp.status, 200)
        self.assertEqual(payload.get("status"), "ok")
        self.assertIn("service", payload)
