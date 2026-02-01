export type MissingSignalReason =
  | "UNAVAILABLE_OR_BLOCKED"
  | "THREW"
  | "TIMEOUT"
  | "DISABLED_BY_TIER"
  | "DISABLED_BY_CONFIG"
  | "CONSENT_DENIED";

export type MissingSignal = { name: string; reason: MissingSignalReason; detail?: string };

export function mergeMissingSignals(...lists: Array<MissingSignal[] | undefined | null>): MissingSignal[] {
  const map = new Map<string, MissingSignal>();
  for (const list of lists) {
    if (!list) continue;
    for (const item of list) {
      if (!item || typeof item.name !== "string" || typeof item.reason !== "string") continue;
      const name = item.name.trim();
      if (!name) continue;
      const key = `${name}:${item.reason}`;
      if (!map.has(key)) {
        map.set(key, { name, reason: item.reason, detail: sanitizeDetail(item.detail) });
      }
    }
  }
  return Array.from(map.values());
}

function sanitizeDetail(detail?: string): string | undefined {
  if (!detail || typeof detail !== "string") return undefined;
  const trimmed = detail.trim();
  if (!trimmed) return undefined;
  // Avoid leaking URLs or raw error payloads; keep short, generic hints only.
  const noUrls = trimmed.replace(/https?:\/\/\S+/gi, "[URL]");
  const clipped = noUrls.slice(0, 80);
  return clipped;
}
