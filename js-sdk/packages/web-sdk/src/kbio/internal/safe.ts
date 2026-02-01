export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  onTimeout?: () => void
): Promise<{ ok: true; value: T } | { ok: false; reason: "TIMEOUT" | "THREW" }> {
  if (timeoutMs <= 0) return { ok: false, reason: "TIMEOUT" };
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const res = await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("timeout")), timeoutMs);
      })
    ]);
    return { ok: true, value: res as T };
  } catch (e) {
    const isTimeout = e instanceof Error && e.message === "timeout";
    if (isTimeout) {
      try {
        onTimeout?.();
      } catch {
        // ignore
      }
      return { ok: false, reason: "TIMEOUT" };
    }
    return { ok: false, reason: "THREW" };
  } finally {
    if (timer) clearTimeout(timer);
  }
}
