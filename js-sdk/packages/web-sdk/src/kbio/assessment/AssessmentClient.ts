import type { KbioAssessment } from "../types";
import { KbioError } from "../types";
import type { IdentityManager } from "../internal/identityManager";
import type { PrivacyManager } from "../internal/privacyManager";
import type { ResolvedConfig } from "../internal/config";

export class AssessmentClient {
  private cached?: { assessment: KbioAssessment; atMs: number };
  private inflight?: Promise<KbioAssessment>;

  constructor(
    private config: ResolvedConfig,
    private identity: IdentityManager,
    private privacy: PrivacyManager
  ) {}

  applyConfig(config: ResolvedConfig): void {
    this.config = config;
  }

  async getAssessment(options?: {
    forceFlush?: () => Promise<void>;
    action?: { name: string; id?: string };
    timeoutMs?: number;
    cacheTtlMs?: number;
  }): Promise<KbioAssessment> {
    if (!this.privacy.isCollectionAllowed()) {
      throw new KbioError({
        code: "CONSENT_DENIED",
        message: "Consent is required before requesting risk assessment.",
        recommended_action: "CHALLENGE"
      });
    }

    const ttl = options?.cacheTtlMs ?? this.config.assessment.cacheTtlMs;
    if (ttl > 0 && this.cached && Date.now() - this.cached.atMs <= ttl) return this.cached.assessment;

    if (this.inflight) return this.inflight;

    this.inflight = (async () => {
      if (options?.forceFlush) await options.forceFlush();

      const body = JSON.stringify({
        identity: this.identity.getSnapshot(),
        action: options?.action
      });

      const timeoutMs = options?.timeoutMs ?? this.config.assessment.timeoutMs;
      const assessment = await this.fetchAssessment(body, timeoutMs);
      this.cached = { assessment, atMs: Date.now() };
      return assessment;
    })().finally(() => {
      this.inflight = undefined;
    });

    return this.inflight;
  }

  private async fetchAssessment(body: string, timeoutMs: number): Promise<KbioAssessment> {
    const { signal, cleanup, didTimeout } = abortSignalForTimeout(timeoutMs);
    try {
      const response = await fetch(this.config.assessment.endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.config.api_key}`
        },
        body,
        signal
      } as any);

      const text = await response.text().catch(() => "");
      if (response.status >= 200 && response.status < 300) {
        const parsed = JSON.parse(text);
        return normalizeAssessment(parsed, this.identity.getSnapshot(), optionsAction(body));
      }
      if (response.status === 401 || response.status === 403) {
        throw new KbioError({ code: "UNAUTHORIZED", message: "Unauthorized assessment request.", recommended_action: "DENY" });
      }
      if (response.status >= 500) {
        throw new KbioError({ code: "BACKEND_5XX", message: `Backend error (${response.status}).`, recommended_action: "CHALLENGE" });
      }
      throw new KbioError({ code: "BAD_REQUEST", message: `Bad request (${response.status}).`, recommended_action: "RETRY" });
    } catch (e) {
      if (didTimeout() || (e instanceof Error && e.name === "AbortError")) {
        throw new KbioError({
          code: "TIMEOUT",
          message: "Assessment request timed out.",
          recommended_action: "CHALLENGE"
        });
      }
      if (e instanceof KbioError) throw e;
      throw new KbioError({
        code: "NETWORK",
        message: e instanceof Error ? e.message : "Network error",
        recommended_action: "CHALLENGE"
      });
    } finally {
      cleanup();
    }
  }
}

function optionsAction(body: string): { name: string; id?: string } | undefined {
  try {
    const parsed = JSON.parse(body);
    return parsed.action;
  } catch {
    return undefined;
  }
}

function normalizeAssessment(input: any, identity: { device_id: string; session_id: string }, action?: { name: string; id?: string }): KbioAssessment {
  const score = clampInt(Number(input?.score ?? input?.risk_score ?? 0), 0, 100);
  const now = new Date().toISOString();
  return {
    score,
    assessment_id: String(input?.assessment_id ?? input?.id ?? "asmt_" + Math.random().toString(16).slice(2)),
    session_id: String(input?.session_id ?? identity.session_id),
    device_id: String(input?.device_id ?? identity.device_id),
    calculated_at: String(input?.calculated_at ?? input?.received_at ?? now),
    expires_at: input?.expires_at ? String(input.expires_at) : undefined,
    decision: input?.decision ? String(input.decision) : undefined,
    risk_level: input?.risk_level ? String(input.risk_level) : undefined,
    top_factors: Array.isArray(input?.top_factors)
      ? input.top_factors
          .filter((x: any) => x && typeof x.signal === "string" && typeof x.summary === "string")
          .slice(0, 10)
          .map((x: any) => ({ signal: x.signal, weight: Number(x.weight ?? 0), summary: x.summary }))
      : undefined,
    action
  };
}

function clampInt(value: number, min: number, max: number): number {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function abortSignalForTimeout(timeoutMs: number): {
  signal: AbortSignal | undefined;
  cleanup: () => void;
  didTimeout: () => boolean;
} {
  if (timeoutMs <= 0) return { signal: undefined, cleanup: () => {}, didTimeout: () => false };
  if (typeof AbortController === "undefined") return { signal: undefined, cleanup: () => {}, didTimeout: () => false };

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    try {
      controller.abort(new Error("assessment_timeout"));
    } catch {
      controller.abort();
    }
  }, timeoutMs);

  return { signal: controller.signal, cleanup: () => clearTimeout(timer), didTimeout: () => timedOut };
}
