"""End-to-end UI test for the photo forensics flow."""

from __future__ import annotations

import json
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE_URL = "http://localhost:3001/photo-forensics"

FAKE_FILE = Path(
    "/Users/sri/Documents/Kreesalis/kbio-v2/kpaiphoto/image_datasets/datasets/"
    "kshitizbhargava/deepfake-face-images/versions/1/Final Dataset/Fake/fake_100_aug_0.jpg"
)
REAL_FILE = Path(
    "/Users/sri/Documents/Kreesalis/kbio-v2/kpaiphoto/image_datasets/datasets/"
    "kshitizbhargava/deepfake-face-images/versions/1/Final Dataset/Real/02725.jpg"
)

OUTPUT_PATH = Path("/Users/sri/Documents/Kreesalis/kbio-v2/logs/e2e_photo_forensics_results.json")


def _wait_for_results(page) -> dict:
    page.wait_for_selector("text=Forensics Report", timeout=120000)
    report_pre = page.locator("h2:has-text('Forensics Report')").locator(
        "xpath=ancestor::section[1]//pre[contains(@class,'code-block')]"
    )
    report_text = report_pre.inner_text()
    report = json.loads(report_text)
    raw_pre = page.locator("h2:has-text('Raw Response')").locator(
        "xpath=ancestor::section[1]//pre[contains(@class,'code-block')]"
    )
    raw_text = raw_pre.inner_text()
    raw = json.loads(raw_text)
    return {"report": report, "raw": raw}


def _run_case(page, label: str, file_path: Path) -> dict:
    last_error: Exception | None = None
    for _ in range(3):
        try:
            page.goto(BASE_URL, wait_until="domcontentloaded", timeout=120000)
            page.wait_for_load_state("networkidle", timeout=120000)
            page.wait_for_selector("text=Photo Forensics", timeout=120000)
            last_error = None
            break
        except Exception as exc:  # noqa: BLE001
            last_error = exc
            page.wait_for_timeout(5000)
    if last_error is not None:
        raise last_error

    upload_button = page.get_by_role("button", name="Upload")
    if upload_button.is_visible() and "active" not in (upload_button.get_attribute("class") or ""):
        upload_button.click()

    file_input = page.locator("input[type='file']")
    file_input.set_input_files(str(file_path))

    run_button = page.get_by_role("button", name="Run Forensics")
    run_button.click()

    payload = _wait_for_results(page)
    report = payload.get("report", {})
    raw = payload.get("raw", {})

    decision = report.get("decision", {})
    ai_detection = report.get("ai_detection")
    provenance = report.get("provenance")
    api_base = page.locator(".signal-card").nth(0).inner_text() if page.locator(".signal-card").count() else None
    analysis_result = (raw.get("result") or {}) if isinstance(raw, dict) else {}
    model_version = analysis_result.get("model_version")
    model = analysis_result.get("model")

    screenshot_path = Path(
        f"/Users/sri/Documents/Kreesalis/kbio-v2/logs/e2e_photo_forensics_{label}.png"
    )
    page.screenshot(path=str(screenshot_path), full_page=True)

    return {
        "label": label,
        "file": str(file_path),
        "api_base": api_base,
        "model_version": model_version,
        "model": model,
        "decision": decision,
        "ai_detection": ai_detection,
        "provenance": provenance,
        "anomaly_score": report.get("anomaly_score"),
        "anomaly_label": report.get("anomaly_label"),
        "screenshot": str(screenshot_path),
    }


def main() -> None:
    results = {
        "started_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "cases": [],
    }

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()
        page.set_default_timeout(120000)

        results["cases"].append(_run_case(page, "fake", FAKE_FILE))
        results["cases"].append(_run_case(page, "real", REAL_FILE))

        browser.close()

    results["finished_at"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_PATH.write_text(json.dumps(results, indent=2))
    print(json.dumps(results, indent=2))
    print(f"Wrote results: {OUTPUT_PATH}")


if __name__ == "__main__":
    main()
