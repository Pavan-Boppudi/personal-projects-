import { expect, test } from "@playwright/test";

test("payload includes capability matrix", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("btn-grant").click();
  await page.getByTestId("btn-flush").click();

  await expect
    .poll(async () => {
      const streamText = (await page.getByTestId("server-stream").textContent()) ?? "[]";
      const events = JSON.parse(streamText) as Array<any>;
      const payloadEvent = events.find((e) => e?.type === "payload");
      return payloadEvent?.payload;
    })
    .toBeTruthy();

  const streamText = (await page.getByTestId("server-stream").textContent()) ?? "[]";
  const events = JSON.parse(streamText) as Array<any>;
  const payloadEvent = events.find((e) => e?.type === "payload");
  const p = payloadEvent?.payload;

  expect(p).toBeTruthy();
  expect(p.capabilities).toBeTruthy();
  expect(p.capabilities.env).toBeTruthy();
  expect(typeof p.capabilities.env.browser).toBe("boolean");
  expect(p.capabilities.storage).toBeTruthy();
  expect(typeof p.capabilities.storage.local_storage?.available).toBe("boolean");

  if (p.missing_signals !== undefined) {
    expect(Array.isArray(p.missing_signals)).toBe(true);
  }
});
