"""Integration test: start uvicorn and POST /v1/images/process with a multipart upload.

Notes:
- Uses only stdlib `unittest` (no pytest).
- Avoids mocks; it starts a real local server on an ephemeral port.
"""

from __future__ import annotations

import base64
import json
import os
import socket
import subprocess
import sys
import time
import unittest
import urllib.request
from pathlib import Path


_TINY_PNG = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAoMBgQGv0KkAAAAASUVORK5CYII="
)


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


def _multipart_form(*, field_name: str, filename: str, content_type: str, file_bytes: bytes) -> tuple[bytes, str]:
    boundary = "----kaidetect-boundary-7f2a3b1c"
    crlf = "\r\n"
    parts: list[bytes] = []
    parts.append(f"--{boundary}{crlf}".encode())
    parts.append(
        (
            f'Content-Disposition: form-data; name="{field_name}"; filename="{filename}"{crlf}'
            f"Content-Type: {content_type}{crlf}{crlf}"
        ).encode()
    )
    parts.append(file_bytes)
    parts.append(crlf.encode())
    parts.append(f"--{boundary}--{crlf}".encode())
    body = b"".join(parts)
    return body, boundary


class TestImagePipelineHttp(unittest.TestCase):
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

    def test_process_image(self) -> None:
        body, boundary = _multipart_form(
            field_name="file",
            filename="tiny.png",
            content_type="image/png",
            file_bytes=_TINY_PNG,
        )

        req = urllib.request.Request(
            url=f"http://127.0.0.1:{self.port}/v1/images/process",
            method="POST",
            data=body,
            headers={"Content-Type": f"multipart/form-data; boundary={boundary}"},
        )

        with urllib.request.urlopen(req, timeout=5.0) as resp:
            payload = json.loads(resp.read().decode("utf-8"))

        self.assertEqual(resp.status, 200)
        self.assertEqual(payload["filename"], "tiny.png")
        self.assertEqual(payload["content_type"], "image/png")
        self.assertEqual(payload["size_bytes"], len(_TINY_PNG))

        step_names = [s["name"] for s in payload["steps"]]
        self.assertIn("basic_metadata", step_names)
        self.assertIn("sha256", step_names)
        self.assertIn("image_sanity", step_names)
