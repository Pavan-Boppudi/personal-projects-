import type { DiagnosticsManager } from "../internal/diagnosticsManager";
import type { PrivacyManager } from "../internal/privacyManager";
import type { MissingSignal } from "../internal/missingSignals";
import { uuidV4 } from "../internal/uuid";

export class NetworkCollector {
  private enabled: boolean;
  private lastEndpointRttMs?: number;

  constructor(input: { enabled: boolean }, private privacy: PrivacyManager, private diagnostics: DiagnosticsManager) {
    this.enabled = input.enabled;
  }

  applyConfig(input: { enabled: boolean }): void {
    this.enabled = input.enabled;
  }

  recordEndpointRttMs(ms: number): void {
    if (!Number.isFinite(ms) || ms < 0) return;
    this.lastEndpointRttMs = Math.floor(ms);
  }

  flush(): { fingerprint_id: string; signals: any; missing_signals: MissingSignal[] } | undefined {
    if (!this.enabled) return undefined;
    if (!this.privacy.isCollectionAllowed()) return undefined;

    const missing: MissingSignal[] = [];
    const fingerprint_id = `fp_net_${uuidV4()}`;
    const signals: any = {};

    signals.connection = safeConnectionHints(missing);
    if (this.lastEndpointRttMs !== undefined) signals.endpoint_rtt_ms = this.lastEndpointRttMs;
    signals.resource_timing_summary = safeResourceTimingSummary(missing);
    signals.webrtc = { available: hasWebrtc() };

    return { fingerprint_id, signals, missing_signals: missing };
  }
}

function safeConnectionHints(missing: MissingSignal[]): any {
  try {
    const nav: any = typeof navigator !== "undefined" ? navigator : undefined;
    const conn = nav?.connection ?? nav?.mozConnection ?? nav?.webkitConnection;
    if (!conn) {
      missing.push({ name: "connection_api", reason: "UNAVAILABLE_OR_BLOCKED" });
      return {};
    }
    const out: any = {};
    if (typeof conn.type === "string") out.type = conn.type;
    if (typeof conn.effectiveType === "string") out.effective_type = conn.effectiveType;
    if (typeof conn.rtt === "number" && conn.rtt >= 0) out.rtt_ms = Math.floor(conn.rtt);
    if (typeof conn.downlink === "number" && conn.downlink >= 0) out.downlink_mbps = conn.downlink;
    if (typeof conn.saveData === "boolean") out.save_data = conn.saveData;
    return out;
  } catch (e) {
    missing.push({ name: "connection_api", reason: "THREW", detail: e instanceof Error ? e.message : "threw" });
    return {};
  }
}

function hasWebrtc(): boolean {
  try {
    return typeof (globalThis as any).RTCPeerConnection === "function";
  } catch {
    return false;
  }
}

function safeResourceTimingSummary(missing: MissingSignal[]): any {
  try {
    if (typeof performance === "undefined" || typeof performance.getEntriesByType !== "function") {
      missing.push({ name: "resource_timing", reason: "UNAVAILABLE_OR_BLOCKED" });
      return { count: 0 };
    }
    const entries = performance.getEntriesByType("resource") as any[];
    if (!Array.isArray(entries) || entries.length === 0) return { count: 0 };
    const tail = entries.slice(-50);

    const dns: number[] = [];
    const connect: number[] = [];
    const ttfb: number[] = [];
    const response: number[] = [];

    for (const e of tail) {
      const ds = clampNonNeg((e.domainLookupEnd ?? 0) - (e.domainLookupStart ?? 0));
      const cs = clampNonNeg((e.connectEnd ?? 0) - (e.connectStart ?? 0));
      const ts = clampNonNeg((e.responseStart ?? 0) - (e.requestStart ?? 0));
      const rs = clampNonNeg((e.responseEnd ?? 0) - (e.responseStart ?? 0));
      dns.push(ds);
      connect.push(cs);
      ttfb.push(ts);
      response.push(rs);
    }

    return {
      count: tail.length,
      dns_ms_p50: p50(dns),
      connect_ms_p50: p50(connect),
      ttfb_ms_p50: p50(ttfb),
      response_ms_p50: p50(response)
    };
  } catch (e) {
    missing.push({ name: "resource_timing", reason: "THREW", detail: e instanceof Error ? e.message : "threw" });
    return { count: 0 };
  }
}

function clampNonNeg(n: number): number {
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.floor(n);
}

function p50(arr: number[]): number {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.floor((s.length - 1) * 0.5)];
}
