import json
import os
import time
import urllib.request

from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC


NEXT_URL = os.environ.get("KBIO_NEXT_URL", "http://127.0.0.1:3000")
BACKEND_SESSIONS_URL = os.environ.get("KBIO_BACKEND_SESSIONS_URL", "http://127.0.0.1:8000/sessions?limit=10")


def fetch_json(url: str):
    with urllib.request.urlopen(url, timeout=5) as r:
        return json.loads(r.read().decode("utf-8"))


def main() -> int:
    chrome_options = webdriver.ChromeOptions()
    chrome_options.add_argument("--disable-dev-shm-usage")
    chrome_options.add_argument("--no-sandbox")
    # Headed by default (user asked to open the browser). Set KBIO_HEADLESS=1 for CI.
    if os.environ.get("KBIO_HEADLESS") == "1":
        chrome_options.add_argument("--headless=new")

    driver = webdriver.Chrome(options=chrome_options)
    wait = WebDriverWait(driver, 20)

    try:
        driver.get(NEXT_URL)

        wait.until(EC.text_to_be_present_in_element((By.CSS_SELECTOR, "[data-testid='sdk-status']"), "initialized"))

        # Ensure we are pointed at a backend endpoint (not required, but useful sanity).
        endpoint_text = wait.until(EC.presence_of_element_located((By.CSS_SELECTOR, "[data-testid='endpoint']"))).text
        print("endpoint:", endpoint_text)

        # Grant consent then flush twice.
        wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, "[data-testid='btn-grant']"))).click()

        def click_flush():
            wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, "[data-testid='btn-flush']"))).click()

        click_flush()

        # Wait for last flush to become non-null.
        def last_flush_not_null(_):
            txt = driver.find_element(By.CSS_SELECTOR, "[data-testid='last-flush']").text.strip()
            return txt != "null"

        wait.until(last_flush_not_null)
        print("last_flush:", driver.find_element(By.CSS_SELECTOR, "[data-testid='last-flush']").text)

        click_flush()
        time.sleep(0.5)

        # Verify backend has at least one session.
        sessions = fetch_json(BACKEND_SESSIONS_URL)
        assert isinstance(sessions.get("sessions"), list)
        assert len(sessions["sessions"]) >= 1
        print("backend sessions:", len(sessions["sessions"]))

        # Keep browser open briefly for visibility.
        time.sleep(2.0)
        return 0
    finally:
        driver.quit()


if __name__ == "__main__":
    raise SystemExit(main())

