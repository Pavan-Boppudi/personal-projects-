from __future__ import annotations

import json
import sys

from playwright.sync_api import sync_playwright


BACKEND_BASE = "http://127.0.0.1:8085"
FRONTEND_BASE = "http://127.0.0.1:3005"


def main() -> int:
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()

        # API health check via Playwright's request context.
        req = page.request
        resp = req.get(f"{BACKEND_BASE}/v1/health")
        assert resp.status == 200, f"Expected 200, got {resp.status}"
        payload = resp.json()
        assert payload.get("status") == "ok", f"Unexpected payload: {payload}"

        # Minimal frontend check.
        page.goto(FRONTEND_BASE, wait_until="networkidle")
        page.wait_for_selector("#status", state="visible", timeout=10_000)
        page.wait_for_function("document.querySelector('#status')?.textContent === 'ok'", timeout=10_000)

        # Optional diagnostics for CI/logs.
        print(json.dumps({"api_health": payload, "frontend_ok": True}, indent=2))
        browser.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

