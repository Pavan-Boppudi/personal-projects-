import type { ResolvedConfig } from "../internal/config";
import type { DiagnosticsManager } from "../internal/diagnosticsManager";
import type { Logger } from "../internal/logger";
import type { PrivacyManager } from "../internal/privacyManager";
import { sleepMs } from "../internal/sleep";
import { SDK_VERSION } from "../constants";

export class FingerprintClient {
  private config: ResolvedConfig;
  private logger: Logger;
  private diagnostics: DiagnosticsManager;
  private privacy: PrivacyManager;

  constructor(config: ResolvedConfig, logger: Logger, diagnostics: DiagnosticsManager, privacy: PrivacyManager) {
    this.config = config;
    this.logger = logger;
    this.diagnostics = diagnostics;
    this.privacy = privacy;
  }

  applyConfig(config: ResolvedConfig): void {
    this.config = config;
  }

  async upload(
    payload: Record<string, unknown>,
    opts?: { timeoutMs?: number }
  ): Promise<{ ok: boolean; status?: number; response?: Record<string, unknown> }> {
    if (!this.privacy.isCollectionAllowed()) {
      this.diagnostics.inc("fp_upload_blocked_by_consent", 1);
      return { ok: false };
    }

    const endpoint = this.config.fingerprint.endpoint;
    if (this.isProduction() && !endpoint.startsWith("https://")) {
      throw new Error("kbio: fingerprint endpoint must use HTTPS in production");
    }

    const body = JSON.stringify(payload);
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${this.config.api_key}`,
      "X-SDK-Version": SDK_VERSION
    };

    const retry = this.config.transport.retry;
    const maxAttempts = Math.max(0, retry.max_attempts);

    for (let attempt = 0; attempt <= maxAttempts; attempt += 1) {
      const res = await this.sendOnce(endpoint, body, headers, opts?.timeoutMs ?? 10_000);
      if (res.ok) {
        this.diagnostics.inc("fp_upload_ok", 1);
        return { ok: true, status: res.status, response: res.response };
      }

      this.diagnostics.inc("fp_upload_failed", 1);
      if (!res.retryable) return { ok: false, status: res.status };

      const base = retry.base_delay_ms;
      const exp = Math.min(retry.max_delay_ms, base * Math.pow(2, attempt));
      const jitter = retry.jitter ? exp * (0.5 + Math.random()) : exp;
      await sleepMs(Math.floor(jitter));
    }

    return { ok: false };
  }

  private async sendOnce(
    endpoint: string,
    body: string,
    headers: Record<string, string>,
    timeoutMs: number
  ): Promise<{ ok: true; status: number; response?: Record<string, unknown> } | { ok: false; retryable: boolean; status?: number }>
  {
    try {
      if (typeof fetch === "undefined") return { ok: false, retryable: true };
      const { signal, cleanup } = abortSignalForTimeout(timeoutMs);
      const response = await fetch(endpoint, { method: "POST", headers, body, signal });
      cleanup();
      if (response.ok) {
        const text = await response.text().catch(() => "");
        let parsed: any = undefined;
        try {
          parsed = text ? JSON.parse(text) : undefined;
        } catch {
          parsed = undefined;
        }
        const responseData: Record<string, unknown> | undefined = parsed && typeof parsed === "object"
          ? {
              device_id: parsed.deviceId ?? parsed.device_id ?? parsed.id,
              match_confidence: parsed.matchConfidence ?? parsed.match_confidence ?? parsed.confidence,
              risk_flags: parsed.riskFlags ?? parsed.risk_flags
            }
          : undefined;
        return { ok: true, status: response.status, response: responseData };
      }
      if (response.status === 400 || response.status === 401) return { ok: false, retryable: false, status: response.status };
      if (response.status === 429 || response.status >= 500) return { ok: false, retryable: true, status: response.status };
      return { ok: false, retryable: false, status: response.status };
    } catch {
      return { ok: false, retryable: true };
    }
  }

  private isProduction(): boolean {
    try {
      if (typeof window === "undefined") return false;
      const host = window.location?.hostname ?? "";
      return host !== "localhost" && host !== "127.0.0.1" && host !== "";
    } catch {
      return false;
    }
  }
}

function abortSignalForTimeout(timeoutMs: number): { signal: AbortSignal | undefined; cleanup: () => void } {
  if (timeoutMs <= 0) return { signal: undefined, cleanup: () => {} };
  if (typeof AbortController === "undefined") return { signal: undefined, cleanup: () => {} };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return { signal: controller.signal, cleanup: () => clearTimeout(timer) };
}
