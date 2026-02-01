// @vitest-environment jsdom
import { describe, expect, test, vi, afterEach } from "vitest";
import kbio from "../index";

afterEach(() => {
  try {
    kbio.destroy();
  } catch {
    // ignore
  }
});

describe("kbio public surface", () => {
  test("flush is blocked when consent not granted (required mode)", async () => {
    const fetchMock = vi.fn(async () => ({ status: 200, text: async () => "ok" }));
    // @ts-expect-error override global
    globalThis.fetch = fetchMock;

    kbio.init({ app_id: "a", api_key: "sk_test_b", endpoint: "https://kbio.example/telemetry", privacy: { consent_mode: "required" } });
    const res = await kbio.flush({ timeoutMs: 50 });
    expect(res.sent).toBe(0);
    expect(fetchMock).toHaveBeenCalledTimes(0);
  });

  test("emits payload events on successful flush", async () => {
    const fetchMock = vi.fn(async () => ({ status: 200, text: async () => JSON.stringify({ risk_score: 42 }) }));
    // @ts-expect-error override global
    globalThis.fetch = fetchMock;

    const queued: any[] = [];
    const sent: any[] = [];
    const assessments: any[] = [];

    kbio.init({
      app_id: "a",
      api_key: "sk_test_b",
      endpoint: "https://kbio.example/telemetry",
      privacy: { consent_mode: "required" },
      transport: { mode: "manual", retry: { max_attempts: 0 } }
    });

    kbio.on("payload_queued", (p) => queued.push(p));
    kbio.on("payload_sent", (p) => sent.push(p));
    kbio.on("assessment_received", (p) => assessments.push(p));

    kbio.setConsent({ fraudPrevention: true }, "test");
    const res = await kbio.flush({ timeoutMs: 1000 });
    expect(res.sent).toBe(1);
    expect(queued.length).toBe(1);
    expect(sent.length).toBe(1);
    expect(assessments.length).toBe(1);
  });

  test("selfTest is blocked when diagnostics.debug is false", async () => {
    kbio.init({
      app_id: "a",
      api_key: "sk_test_b",
      endpoint: "https://kbio.example/telemetry",
      diagnostics: { debug: false },
      transport: { mode: "manual", queue_storage: "disabled" }
    });

    const res = await kbio.selfTest();
    expect(res.status).toBe("blocked");
  });
});
