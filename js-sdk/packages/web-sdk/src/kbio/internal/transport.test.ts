import { describe, expect, test, vi } from "vitest";
import { resolveConfig } from "./config";
import { makeQueueEntry, Transport } from "./transport";
import { createLogger } from "./logger";
import { MemoryQueueStore } from "./memoryQueueStore";

function mockResponse(status: number, body = ""): { status: number; text: () => Promise<string> } {
  return { status, text: async () => body };
}

describe("Transport", () => {
  test("enqueue + flush sends with idempotency and Authorization", async () => {
    const cfg = resolveConfig({
      app_id: "a",
      api_key: "sk_test_123",
      endpoint: "https://kbio.example/telemetry",
      transport: { mode: "manual", retry: { max_attempts: 0 } }
    });

    const fetchMock = vi.fn(async (_url: any, _init: any) => mockResponse(200, JSON.stringify({ ok: true })));
    // @ts-expect-error override global
    globalThis.fetch = fetchMock;

    const t = new Transport(cfg, createLogger({ debug: false }), new MemoryQueueStore());
    await t.init();
    const body = JSON.stringify({ hello: "world" });
    const enq = await t.enqueue(makeQueueEntry({ payloadId: "pid-1", body, createdAtMs: Date.now(), sha256: "deadbeef" }));
    expect(enq.ok).toBe(true);
    const res = await t.flush({ timeoutMs: 1000 });
    expect(res.sent).toBe(1);

    const call = fetchMock.mock.calls[0];
    expect(call[0]).toBe("https://kbio.example/telemetry");
    expect(call[1].method).toBe("POST");
    expect(call[1].headers["X-Idempotency-Key"]).toBe("pid-1");
    expect(call[1].headers.Authorization).toContain("sk_test_123");
  });

  test("HTTP 400 is treated as non-retryable (drops payload)", async () => {
    const cfg = resolveConfig({
      app_id: "a",
      api_key: "sk_test_b",
      endpoint: "https://kbio.example/telemetry",
      transport: { mode: "manual", retry: { max_attempts: 2, base_delay_ms: 0, max_delay_ms: 0, jitter: false } }
    });

    const fetchMock = vi.fn(async () => mockResponse(400, "bad"));
    // @ts-expect-error override global
    globalThis.fetch = fetchMock;

    const t = new Transport(cfg, createLogger({ debug: false }), new MemoryQueueStore());
    await t.init();
    await t.enqueue(makeQueueEntry({ payloadId: "pid-1", body: JSON.stringify({ x: 1 }), createdAtMs: Date.now(), sha256: "deadbeef" }));
    const res = await t.flush({ timeoutMs: 1000 });
    expect(res.failed).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(t.getStats().queued).toBe(0);
  });

  test("retries on HTTP 500", async () => {
    const cfg = resolveConfig({
      app_id: "a",
      api_key: "sk_test_b",
      endpoint: "https://kbio.example/telemetry",
      transport: { mode: "manual", retry: { max_attempts: 2, base_delay_ms: 0, max_delay_ms: 0, jitter: false } }
    });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(mockResponse(500, "oops"))
      .mockResolvedValueOnce(mockResponse(200, "ok"));
    // @ts-expect-error override global
    globalThis.fetch = fetchMock;

    const t = new Transport(cfg, createLogger({ debug: false }), new MemoryQueueStore());
    await t.init();
    await t.enqueue(makeQueueEntry({ payloadId: "pid-1", body: JSON.stringify({ x: 1 }), createdAtMs: Date.now(), sha256: "deadbeef" }));
    const res = await t.flush({ timeoutMs: 1000 });
    expect(res.sent).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test("backpressure drop_oldest makes room", async () => {
    const cfg = resolveConfig({
      app_id: "a",
      api_key: "sk_test_b",
      endpoint: "https://kbio.example/telemetry",
      transport: { mode: "manual", max_queue_bytes: 80, backpressure_policy: "drop_oldest" }
    });

    // @ts-expect-error override global (not used in this test)
    globalThis.fetch = vi.fn();

    const t = new Transport(cfg, createLogger({ debug: false }), new MemoryQueueStore());
    await t.init();
    const a = await t.enqueue(makeQueueEntry({ payloadId: "a", body: JSON.stringify({ a: "x".repeat(30) }), createdAtMs: Date.now(), sha256: "deadbeef" }));
    const b = await t.enqueue(makeQueueEntry({ payloadId: "b", body: JSON.stringify({ b: "y".repeat(30) }), createdAtMs: Date.now(), sha256: "deadbeef" }));
    const c = await t.enqueue(makeQueueEntry({ payloadId: "c", body: JSON.stringify({ c: "z".repeat(30) }), createdAtMs: Date.now(), sha256: "deadbeef" }));
    expect(a.ok).toBe(true);
    expect(b.ok).toBe(true);
    expect(c.ok).toBe(true);
    expect(t.getStats().queued).toBeGreaterThan(0);
  });
});
