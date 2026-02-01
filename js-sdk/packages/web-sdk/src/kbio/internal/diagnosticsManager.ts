import type { KbioDiagnostics, KbioHealth, PersistedDiagnostics } from "../types";
import type { ResolvedConfig } from "./config";
import type { PrivacyManager } from "./privacyManager";
import { RingBuffer } from "./ringBuffer";
import { nowIso } from "./time";

export class DiagnosticsManager {
  private readonly recentErrors = new RingBuffer<{ code: string; message: string; at: string }>(20);
  private counters: Record<string, number> = {};
  private active = true;
  private multitab?: KbioDiagnostics["multitab"];
  private longTaskObserver?: PerformanceObserver;
  private longTaskCount = 0;
  private longTaskTotalMs = 0;
  private longTaskMaxMs = 0;
  private longTaskSupported = false;
  private longTaskReason?: string;
  private longTaskWarnMs = 0;
  private lastLongTaskWarnAt = 0;
  private longTaskWarnCb?: (maxMs: number) => void;
  private persistHook?: (snapshot: Omit<PersistedDiagnostics, "saved_at" | "expires_at">) => void;

  constructor(
    private readonly sdk: { name: string; version: string; instance_id: string },
    private capabilities: Record<string, unknown>
  ) {}

  setEnabled(enabled: boolean): void {
    this.active = enabled;
  }

  setCapabilities(capabilities: Record<string, unknown>): void {
    this.capabilities = capabilities;
  }

  setMultitab(info: KbioDiagnostics["multitab"] | undefined): void {
    this.multitab = info ? { ...info, counters: { ...(info.counters ?? {}) }, reasons: info.reasons ? [...info.reasons] : undefined } : undefined;
  }

  setPersistHook(
    hook?: (snapshot: Omit<PersistedDiagnostics, "saved_at" | "expires_at">) => void
  ): void {
    this.persistHook = hook;
  }

  startLongTaskObserver(opts: { enabled: boolean; warnThresholdMs: number; onWarn?: (maxMs: number) => void }): void {
    this.stopLongTaskObserver();
    this.longTaskCount = 0;
    this.longTaskTotalMs = 0;
    this.longTaskMaxMs = 0;
    this.longTaskWarnMs = Math.max(0, Math.floor(opts.warnThresholdMs));
    this.longTaskWarnCb = opts.onWarn;
    if (!opts.enabled) {
      this.longTaskSupported = false;
      this.longTaskReason = "DISABLED";
      return;
    }
    if (typeof PerformanceObserver === "undefined") {
      this.longTaskSupported = false;
      this.longTaskReason = "UNSUPPORTED";
      return;
    }
    try {
      const obs = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const dur = Math.max(0, Number((entry as any).duration ?? 0));
          if (!Number.isFinite(dur)) continue;
          this.longTaskCount += 1;
          this.longTaskTotalMs += dur;
          if (dur > this.longTaskMaxMs) {
            this.longTaskMaxMs = dur;
            this.maybeWarnLongTask(dur);
          }
        }
      });
      obs.observe({ entryTypes: ["longtask"] as any });
      this.longTaskObserver = obs;
      this.longTaskSupported = true;
      this.longTaskReason = undefined;
    } catch {
      this.longTaskSupported = false;
      this.longTaskReason = "UNSUPPORTED";
      this.longTaskObserver = undefined;
    }
  }

  stopLongTaskObserver(): void {
    try {
      this.longTaskObserver?.disconnect();
    } catch {
      // ignore
    }
    this.longTaskObserver = undefined;
  }

  inc(name: string, by = 1): void {
    if (!this.active) return;
    this.counters[name] = (this.counters[name] ?? 0) + by;
  }

  recordError(code: string, message: string): void {
    if (!this.active) return;
    this.recentErrors.push({ code, message: sanitizeMessage(message), at: nowIso() });
    if (this.persistHook) {
      try {
        this.persistHook(this.getPersistableSnapshot());
      } catch {
        // ignore
      }
    }
  }

  snapshot(): { counters: Record<string, number>; lastError?: { code: string; message: string; at: string } } {
    const errs = this.recentErrors.toArray();
    return { counters: { ...this.counters }, lastError: errs[errs.length - 1] };
  }

  getDiagnostics(opts: {
    privacy: PrivacyManager;
    transport: { queued: number; sent: number; failed: number };
  }): KbioDiagnostics {
    const privacy = opts.privacy.getPrivacyBlock();
    return {
      sdk: { ...this.sdk },
      capabilities: this.capabilities,
      privacy: { consent_state: privacy.consent_state, collection_tier: privacy.collection_tier },
      transport: { ...opts.transport },
      counters: { ...this.counters },
      recentErrors: this.recentErrors.toArray(),
      performance: {
        long_task_count: this.longTaskCount,
        long_task_total_ms: Math.round(this.longTaskTotalMs),
        long_task_max_ms: Math.round(this.longTaskMaxMs),
        supported: this.longTaskSupported,
        ...(this.longTaskReason ? { reason: this.longTaskReason } : {})
      },
      multitab: this.multitab
    };
  }

  getPersistableSnapshot(): Omit<PersistedDiagnostics, "saved_at" | "expires_at"> {
    const errs = this.recentErrors.toArray();
    const last = errs[errs.length - 1];
    return {
      counters: { ...this.counters },
      last_error: last ? { code: last.code, at: last.at } : undefined,
      recent_error_codes: errs.map((e) => e.code)
    };
  }

  private maybeWarnLongTask(maxMs: number): void {
    if (!this.longTaskWarnCb || this.longTaskWarnMs <= 0) return;
    if (maxMs < this.longTaskWarnMs) return;
    const now = Date.now();
    if (now - this.lastLongTaskWarnAt < 30_000) return;
    this.lastLongTaskWarnAt = now;
    try {
      this.longTaskWarnCb(maxMs);
    } catch {
      // ignore
    }
  }

  health(opts: { config: ResolvedConfig; privacy: PrivacyManager; transport: { failed: number } }): KbioHealth {
    const reasons: string[] = [];
    const consent = opts.privacy.getConsentSnapshot().state;
    if (opts.config.privacy.consent_mode === "required" && consent !== "granted") {
      reasons.push("consent_not_granted");
    }
    if (opts.transport.failed > 0) reasons.push("transport_failures");

    const status: KbioHealth["status"] =
      reasons.includes("consent_not_granted") ? "blocked" : reasons.length ? "degraded" : "ok";

    return { status, reasons, capabilities: this.capabilities };
  }
}

function sanitizeMessage(message: string): string {
  return message.replace(/sk_[a-zA-Z0-9_\\-]+/g, "[REDACTED]");
}
