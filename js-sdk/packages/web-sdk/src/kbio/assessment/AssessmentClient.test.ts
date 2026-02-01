import { describe, expect, test, vi } from "vitest";
import { resolveConfig } from "../internal/config";
import { AssessmentClient } from "./AssessmentClient";
import { KbioError } from "../types";

function makeClient(opts?: { consentAllowed?: boolean }) {
  const config = resolveConfig({
    app_id: "app_test",
    api_key: "sk_test",
    endpoint: "http://127.0.0.1:8000/telemetry",
    transport: { mode: "manual", retry: { max_attempts: 0 } },
    privacy: { consent_mode: "required", respect_privacy_signals: false },
    diagnostics: { enabled: false }
  });

  const identity = {
    getSnapshot: () => ({ device_id: "dev_1", session_id: "sess_1", session_pulse: 1 })
  } as any;

  const privacy = {
    isCollectionAllowed: () => opts?.consentAllowed !== false
  } as any;

  return new AssessmentClient(config, identity, privacy);
}

describe("AssessmentClient", () => {
  test("in-flight dedupe (only one fetch)", async () => {
    const client = makeClient();

    const fetchMock = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 25));
      return {
        status: 200,
        text: async () => JSON.stringify({ score: 42, assessment_id: "asmt_1" })
      } as any;
    });
    (globalThis as any).fetch = fetchMock;

    const [a1, a2] = await Promise.all([
      client.getAssessment({ cacheTtlMs: 0, timeoutMs: 1000 }),
      client.getAssessment({ cacheTtlMs: 0, timeoutMs: 1000 })
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(a1.score).toBe(42);
    expect(a2.score).toBe(42);
    expect(a2.assessment_id).toBe(a1.assessment_id);
  });

  test("caches within TTL (no second fetch)", async () => {
    const client = makeClient();

    const fetchMock = vi.fn(async () => ({ status: 200, text: async () => JSON.stringify({ score: 55 }) }) as any);
    (globalThis as any).fetch = fetchMock;

    const a1 = await client.getAssessment({ cacheTtlMs: 10_000, timeoutMs: 1000 });
    const a2 = await client.getAssessment({ cacheTtlMs: 10_000, timeoutMs: 1000 });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(a1.score).toBe(55);
    expect(a2.score).toBe(55);
  });

  test("CONSENT_DENIED when collection not allowed", async () => {
    const client = makeClient({ consentAllowed: false });
    await expect(client.getAssessment()).rejects.toMatchObject({ code: "CONSENT_DENIED" });
  });

  test("TIMEOUT when fetch does not resolve", async () => {
    const client = makeClient();

    (globalThis as any).fetch = vi.fn((_url: string, init: any) => {
      const signal: AbortSignal | undefined = init?.signal;
      return new Promise((_resolve, reject) => {
        if (signal) {
          if (signal.aborted) {
            const e = new Error("aborted");
            (e as any).name = "AbortError";
            reject(e);
            return;
          }
          signal.addEventListener(
            "abort",
            () => {
              const e = new Error("aborted");
              (e as any).name = "AbortError";
              reject(e);
            },
            { once: true }
          );
        }
      });
    });

    try {
      await client.getAssessment({ cacheTtlMs: 0, timeoutMs: 25 });
      throw new Error("expected timeout");
    } catch (e) {
      expect(e).toBeInstanceOf(KbioError);
      expect((e as KbioError).code).toBe("TIMEOUT");
    }
  });
});
