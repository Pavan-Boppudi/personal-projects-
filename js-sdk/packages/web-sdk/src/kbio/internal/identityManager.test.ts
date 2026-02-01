// @vitest-environment jsdom
import { describe, expect, test } from "vitest";
import { DEVICE_ID_STORAGE_KEY } from "../constants";
import { IdentityManager } from "./identityManager";

describe("IdentityManager", () => {
  test("persists device_id to localStorage when available", () => {
    window.localStorage.clear();
    const a = new IdentityManager();
    const aId = a.getSnapshot().device_id;
    expect(window.localStorage.getItem(DEVICE_ID_STORAGE_KEY)).toBe(aId);

    const b = new IdentityManager();
    const bId = b.getSnapshot().device_id;
    expect(bId).toBe(aId);
  });

  test("session_id changes on reset and pulse resets", async () => {
    window.localStorage.clear();
    const m = new IdentityManager();
    const before = m.getSnapshot();
    m.nextPulse();
    m.nextPulse();
    expect(m.getSnapshot().session_pulse).toBe(2);

    await m.reset(false);
    const after = m.getSnapshot();
    expect(after.session_id).not.toBe(before.session_id);
    expect(after.session_pulse).toBe(0);
  });

  test("reset(true) clears persisted device id", async () => {
    window.localStorage.clear();
    const m = new IdentityManager();
    const before = m.getSnapshot().device_id;
    expect(window.localStorage.getItem(DEVICE_ID_STORAGE_KEY)).toBe(before);

    await m.reset(true);
    const after = m.getSnapshot().device_id;
    expect(after).not.toBe(before);
    expect(window.localStorage.getItem(DEVICE_ID_STORAGE_KEY)).toBe(after);
  });
});

