import { expect, test } from "@playwright/test";

test("consent + flush produces payload and stores pulses", async ({ page, request }) => {
  const logs: string[] = [];
  page.on("console", (m) => logs.push(`console.${m.type()}: ${m.text()}`));
  page.on("pageerror", (e) => logs.push(`pageerror: ${e.message}`));

  await page.goto("/");

  await expect(page.getByTestId("sdk-status")).toHaveText("initialized");
  await expect(page.getByTestId("diagnostics")).not.toHaveText("null");
  await expect(page.getByTestId("endpoint")).toContainText("/telemetry");

  await page.getByTestId("btn-grant").click();
  await page.getByTestId("input-normal").click();
  await page.keyboard.type("hello world", { delay: 10 });
  await page.mouse.move(200, 200);
  await page.mouse.move(240, 240);
  await page.getByTestId("btn-flush").click();

  try {
    await expect(page.getByTestId("last-flush")).not.toHaveText("null");
  } catch (e) {
    // Surface browser-side errors in the test output.
    // eslint-disable-next-line no-console
    console.log(logs.join("\n"));
    throw e;
  }
  const flushText = (await page.getByTestId("last-flush").textContent()) ?? "null";
  const flushRes = JSON.parse(flushText);
  expect(flushRes.sent).toBeGreaterThanOrEqual(1);

  await expect
    .poll(async () => {
      const txt = (await page.getByTestId("diagnostics").textContent()) ?? "{}";
      const diag = JSON.parse(txt);
      return diag?.transport?.sent ?? 0;
    })
    .toBeGreaterThanOrEqual(1);

  const streamText = (await page.getByTestId("server-stream").textContent()) ?? "[]";
  const events = JSON.parse(streamText) as Array<any>;
  const payloadEvent = events.find((e) => e?.type === "payload");
  expect(payloadEvent).toBeTruthy();

  const sessionId = payloadEvent.payload.identity.session_id as string;
  const pulse = payloadEvent.payload.identity.session_pulse as number;
  expect(sessionId).toBeTruthy();
  expect(pulse).toBeGreaterThan(0);

  // Privacy invariants: no keystroke content / DOM text / raw coords.
  expect(JSON.stringify(payloadEvent.payload)).not.toContain("hello world");
  const keyboard = payloadEvent.payload?.telemetry?.keyboard;
  if (keyboard?.events) {
    expect(Array.isArray(keyboard.events)).toBe(true);
    const first = keyboard.events[0];
    if (first) {
      expect(Array.isArray(first)).toBe(true);
      for (const v of first) {
        const t = typeof v;
        expect(["number", "boolean", "string"].includes(t)).toBe(true);
        if (t === "string") {
          // Only enum-like strings (never actual keystrokes or DOM content).
          expect(v).toMatch(/^[A-Z_]{2,24}$/);
        }
      }
    }
  }
  const mouse = payloadEvent.payload?.telemetry?.mouse;
  if (mouse?.gestures) {
    expect(Array.isArray(mouse.gestures)).toBe(true);
    const first = mouse.gestures[0];
    if (first) {
      expect(Array.isArray(first)).toBe(true);
      for (const v of first) expect(["number", "boolean"].includes(typeof v)).toBe(true);
    }
  }

  await page.getByTestId("btn-flush").click();
  await expect
    .poll(async () => {
      const txt = (await page.getByTestId("diagnostics").textContent()) ?? "{}";
      const diag = JSON.parse(txt);
      return diag?.transport?.sent ?? 0;
    })
    .toBeGreaterThanOrEqual(2);

  const sessions = await (await request.get("http://127.0.0.1:8000/sessions?limit=10")).json();
  expect(Array.isArray(sessions.sessions)).toBe(true);

  const session = await (await request.get(`http://127.0.0.1:8000/sessions/${sessionId}?limit=10`)).json();
  expect(session.session.session_id).toBe(sessionId);
  expect(session.session.last_pulse).toBeGreaterThanOrEqual(2);
  expect(session.pulses.length).toBeGreaterThanOrEqual(2);
});

test("critical action click sends single_event payload with action", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("btn-grant").click();

  await page.getByTestId("btn-critical-login").click();

  await expect
    .poll(async () => {
      const streamText = (await page.getByTestId("server-stream").textContent()) ?? "[]";
      const events = JSON.parse(streamText) as Array<any>;
      return events.find((e) => e?.type === "payload" && e?.payload?.mode === "single_event" && e?.payload?.action === "login");
    })
    .toBeTruthy();
});

test("getAssessment returns structured assessment from backend", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("btn-grant").click();
  await page.getByTestId("input-normal").click();
  await page.keyboard.type("abc", { delay: 5 });

  await page.getByTestId("btn-assess").click();
  await expect(page.getByTestId("last-assessment")).not.toHaveText("null");
  const txt = (await page.getByTestId("last-assessment").textContent()) ?? "null";
  const a = JSON.parse(txt);
  expect(typeof a.assessment_id).toBe("string");
  expect(typeof a.session_id).toBe("string");
  expect(typeof a.device_id).toBe("string");
  expect(typeof a.score).toBe("number");
  expect(a.score).toBeGreaterThanOrEqual(0);
  expect(a.score).toBeLessThanOrEqual(100);
});

test("deny consent blocks flush (no new payload)", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByTestId("sdk-status")).toHaveText("initialized");
  await expect(page.getByTestId("diagnostics")).not.toHaveText("null");

  await page.getByTestId("btn-deny").click();
  const before = (await page.getByTestId("server-stream").textContent()) ?? "[]";

  await page.getByTestId("btn-flush").click();
  await page.waitForTimeout(500);

  const after = (await page.getByTestId("server-stream").textContent()) ?? "[]";
  expect(after).toBe(before);
});
