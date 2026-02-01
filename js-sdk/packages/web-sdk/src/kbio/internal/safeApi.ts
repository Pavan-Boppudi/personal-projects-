import type { MissingSignalReason } from "./missingSignals";
import { withTimeout } from "./safe";

export type SafeResult<T> = { ok: true; value: T } | { ok: false; reason: MissingSignalReason; detail?: string };

export function safeCall<T>(fn: (() => T) | undefined, available = true): SafeResult<T> {
  if (!available || !fn) return { ok: false, reason: "UNAVAILABLE_OR_BLOCKED" };
  try {
    return { ok: true, value: fn() };
  } catch (e) {
    return { ok: false, reason: "THREW", detail: errorDetail(e) };
  }
}

export async function safeCallAsync<T>(
  fn: (() => Promise<T>) | undefined,
  opts?: { available?: boolean; timeoutMs?: number }
): Promise<SafeResult<T>> {
  if (!opts?.available || !fn) return { ok: false, reason: "UNAVAILABLE_OR_BLOCKED" };
  const timeoutMs = Math.max(0, Math.floor(opts?.timeoutMs ?? 0));
  const runner = Promise.resolve().then(fn);
  if (timeoutMs <= 0) {
    try {
      const value = await runner;
      return { ok: true, value };
    } catch (e) {
      return { ok: false, reason: "THREW", detail: errorDetail(e) };
    }
  }
  const res = await withTimeout(runner, timeoutMs);
  if (!res.ok) return { ok: false, reason: res.reason, detail: res.reason === "THREW" ? "threw" : undefined };
  return { ok: true, value: res.value };
}

function errorDetail(e: unknown): string | undefined {
  if (!e) return undefined;
  if (e instanceof Error) return e.name || "error";
  return undefined;
}
