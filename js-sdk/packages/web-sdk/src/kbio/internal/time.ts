export function nowIso(): string {
  return new Date().toISOString();
}

export function perfNowMs(): number {
  if (typeof performance !== "undefined" && typeof performance.now === "function") {
    return Math.max(0, Math.floor(performance.now()));
  }
  return 0;
}

