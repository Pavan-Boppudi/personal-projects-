export function getNormalizedPageUrl(opts?: { allowQueryKeys?: string[] }): string {
  if (typeof window === "undefined") return "about:blank";
  try {
    const url = new URL(window.location.href);
    const allow = (opts?.allowQueryKeys ?? []).filter((x) => typeof x === "string" && x.length);
    const base = `${url.origin}${url.pathname}`;
    if (!allow.length) return base;
    const kept = new URLSearchParams();
    for (const key of allow) {
      const v = url.searchParams.get(key);
      if (v !== null) kept.set(key, v);
    }
    const qs = kept.toString();
    return qs ? `${base}?${qs}` : base;
  } catch {
    return "about:blank";
  }
}
