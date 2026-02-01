export function perfNow(): number {
  try {
    return typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : 0;
  } catch {
    return 0;
  }
}

export function nowMs(): number {
  try {
    return Date.now();
  } catch {
    return 0;
  }
}

export function clampInt(value: number, min: number, max: number): number {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

export function safeNumber(value: unknown): number | undefined {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return undefined;
  return n;
}

export function toPlainArray(input: ArrayLike<number> | undefined, maxLen?: number): number[] {
  if (!input) return [];
  const out: number[] = [];
  const len = typeof maxLen === "number" ? Math.min(input.length, maxLen) : input.length;
  for (let i = 0; i < len; i += 1) out.push(Number(input[i]));
  return out;
}

export function checksum32(input: ArrayLike<number> | string): number {
  let sum = 0;
  if (typeof input === "string") {
    for (let i = 0; i < input.length; i += 1) {
      sum = (sum + input.charCodeAt(i)) >>> 0;
    }
    return sum >>> 0;
  }
  for (let i = 0; i < input.length; i += 1) {
    sum = (sum + (Number(input[i]) & 0xff)) >>> 0;
  }
  return sum >>> 0;
}

export function truncateString(input: string, maxLen: number): string {
  if (input.length <= maxLen) return input;
  return input.slice(0, Math.max(0, maxLen));
}

export function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function safeJson(value: unknown): unknown {
  try {
    return JSON.parse(JSON.stringify(value));
  } catch {
    return undefined;
  }
}
