from __future__ import annotations

from templates_common import code_explained_md


def _requirements_txt() -> str:
    return """# Application
fastapi>=0.110
uvicorn[standard]>=0.27
pydantic>=2
pydantic-settings>=2

# Metrics (Prometheus)
prometheus-client>=0.20
"""


def render_base_templates() -> dict[str, str]:
    return {
        "backend/00_code_explained.md": code_explained_md(
            "backend/",
            "Backend runtime entrypoint (`main.py`), dependencies (`requirements.txt`), and top-level integration tests.",
        ),
        "backend/__init__.py": '"""Backend package root (kept minimal on purpose)."""\n',
        "backend/requirements.txt": _requirements_txt(),
        "backend/main.py": """\"\"\"ASGI entrypoint for the service.

Keep this file tiny:
- It should only expose `app` for ASGI servers (uvicorn/gunicorn).
- App wiring belongs in `backend/app/`.
\"\"\"

from __future__ import annotations

from backend.app._00_factory import create_app

app = create_app()
""",
        "backend/tests/00_code_explained.md": code_explained_md(
            "backend/tests/",
            "Integration-style tests that exercise the app via real HTTP requests (localhost).",
        ),
        "backend/tests/00_test_health_http.py": """\"\"\"Integration test: start uvicorn and call /v1/health.

Notes:
- Uses only stdlib `unittest` (no pytest).
- Avoids mocks; it starts a real local server on an ephemeral port.
\"\"\"

from __future__ import annotations

import json
import os
import socket
import subprocess
import sys
import time
import unittest
import urllib.request


def _free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind((\"127.0.0.1\", 0))
        return int(s.getsockname()[1])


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
    raise RuntimeError(f\"Server not ready after {timeout_s}s: {last_err}\")


class TestHealthHttp(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.port = _free_port()
        env = os.environ.copy()
        env.setdefault(\"LOG_LEVEL\", \"WARNING\")

        cls.proc = subprocess.Popen(
            [
                sys.executable,
                \"-m\",
                \"uvicorn\",
                \"backend.main:app\",
                \"--host\",
                \"127.0.0.1\",
                \"--port\",
                str(cls.port),
                \"--log-level\",
                \"warning\",
            ],
            env=env,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
        )

        _wait_for_ready(f\"http://127.0.0.1:{cls.port}/v1/health\")

    @classmethod
    def tearDownClass(cls) -> None:
        if getattr(cls, \"proc\", None) is None:
            return
        cls.proc.terminate()
        try:
            cls.proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            cls.proc.kill()

    def test_health(self) -> None:
        url = f\"http://127.0.0.1:{self.port}/v1/health\"
        with urllib.request.urlopen(url, timeout=2.0) as resp:
            body = resp.read().decode(\"utf-8\")
            payload = json.loads(body)

        self.assertEqual(resp.status, 200)
        self.assertEqual(payload.get(\"status\"), \"ok\")
        self.assertIn(\"service\", payload)
""",
    }

