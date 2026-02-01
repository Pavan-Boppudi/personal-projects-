export function detectSignalDrift(baseline: any, current: any): Record<string, unknown> {
  if (!baseline || !current) return { changed: {}, suspicious: [], legitimate: [], score: 0 };

  const changed: Record<string, { from: unknown; to: unknown }> = {};
  const legitimate: string[] = [];
  const suspicious: string[] = [];

  const compare = (path: string, a: unknown, b: unknown, rule?: "monotonic" | "screen") => {
    if (a === undefined || b === undefined) return;
    if (JSON.stringify(a) === JSON.stringify(b)) return;
    changed[path] = { from: a, to: b };
    if (rule === "monotonic") {
      legitimate.push(path);
      return;
    }
    if (rule === "screen") {
      legitimate.push(path);
      return;
    }
    suspicious.push(path);
  };

  compare("tier3_monotonic.browser", baseline?.tier3_monotonic?.browser, current?.tier3_monotonic?.browser, "monotonic");
  compare("tier3_monotonic.os", baseline?.tier3_monotonic?.os, current?.tier3_monotonic?.os, "monotonic");
  compare("tier4_semi_stable.timezone", baseline?.tier4_semi_stable?.timezone, current?.tier4_semi_stable?.timezone, "monotonic");
  compare("tier4_semi_stable.languages", baseline?.tier4_semi_stable?.languages, current?.tier4_semi_stable?.languages, "monotonic");
  compare("tier1_hardware.screen", baseline?.tier1_hardware?.screen, current?.tier1_hardware?.screen, "screen");
  compare("tier1_hardware.hardware", baseline?.tier1_hardware?.hardware, current?.tier1_hardware?.hardware, "screen");

  // User agent change without hardware change is suspicious.
  if (baseline?.tier3_monotonic?.user_agent && current?.tier3_monotonic?.user_agent) {
    if (baseline.tier3_monotonic.user_agent !== current.tier3_monotonic.user_agent) {
      suspicious.push("tier3_monotonic.user_agent");
      changed["tier3_monotonic.user_agent"] = { from: baseline.tier3_monotonic.user_agent, to: current.tier3_monotonic.user_agent };
    }
  }

  const score = Math.min(100, suspicious.length * 15 + legitimate.length * 2);
  return { changed, suspicious, legitimate, score };
}
