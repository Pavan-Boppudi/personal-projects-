import type { CollectionTier, KbioExtensionContext, KbioExtensionModule } from "../types";
import type { ResolvedConfig } from "../internal/config";
import type { DiagnosticsManager } from "../internal/diagnosticsManager";
import type { IdentityManager } from "../internal/identityManager";
import type { PrivacyManager } from "../internal/privacyManager";
import type { CapabilitySnapshot } from "../internal/capabilities";
import { utf8ByteLength } from "../internal/bytes";

type ExtensionConfig = ResolvedConfig["extensions"];
type RegisterResult = { ok: true } | { ok: false; reason: string };
type HookName = "init" | "start" | "stop" | "buildPayload";
type RegisteredModule = {
  id: string;
  version?: string;
  collection_tiers: CollectionTier[];
  required_capabilities: string[];
  budgets: { max_payload_bytes: number; max_hook_time_ms: number };
  hooks: NonNullable<KbioExtensionModule["hooks"]>;
};

const MODULE_ID_RE = /^[A-Za-z0-9_.-]{1,64}$/;
const MAX_PAYLOAD_DEPTH = 3;
const MAX_KEYS = 100;
const MAX_ARRAY = 100;
const MAX_STRING = 1024;
const PROHIBITED_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export class ExtensionManager {
  private config: ExtensionConfig;
  private modules = new Map<string, RegisteredModule>();
  private sdkStarted = false;
  private modulesRunning = false;

  constructor(
    config: ExtensionConfig,
    private readonly deps: {
      privacy: PrivacyManager;
      diagnostics: DiagnosticsManager;
      identity: IdentityManager;
      sdk: { name: string; version: string; instance_id: string };
      getCapabilities: () => CapabilitySnapshot | undefined;
      getPagePath: () => string;
    }
  ) {
    this.config = config;
  }

  applyConfig(config: ExtensionConfig): void {
    const wasEnabled = this.config.enabled;
    this.config = config;
    if (wasEnabled && !config.enabled) {
      this.stopModules();
    } else if (!wasEnabled && config.enabled && this.sdkStarted) {
      this.startModules();
    }
  }

  start(): void {
    if (this.sdkStarted) return;
    this.sdkStarted = true;
    if (this.config.enabled) this.startModules();
  }

  stop(): void {
    if (!this.sdkStarted) return;
    this.stopModules();
    this.sdkStarted = false;
  }

  register(module: KbioExtensionModule): RegisterResult {
    if (!module || typeof module !== "object") {
      this.deps.diagnostics.inc("extensions_register_invalid", 1);
      return { ok: false, reason: "invalid_module" };
    }

    if (!this.config.enabled) {
      this.deps.diagnostics.inc("extensions_register_disabled", 1);
      return { ok: false, reason: "extensions_disabled" };
    }

    if (this.modules.size >= this.config.max_modules) {
      this.deps.diagnostics.inc("extensions_register_limit", 1);
      return { ok: false, reason: "max_modules_exceeded" };
    }

    const id = typeof module.id === "string" ? module.id.trim() : "";
    if (!MODULE_ID_RE.test(id)) {
      this.deps.diagnostics.inc("extensions_register_invalid", 1);
      return { ok: false, reason: "invalid_id" };
    }
    if (this.modules.has(id)) {
      this.deps.diagnostics.inc("extensions_register_duplicate", 1);
      return { ok: false, reason: "duplicate_id" };
    }

    const tiers = normalizeTierList(module.collection_tiers);
    if (!tiers.length) {
      this.deps.diagnostics.inc("extensions_register_invalid", 1);
      return { ok: false, reason: "invalid_tiers" };
    }

    const budgets = module.budgets;
    if (!budgets || typeof budgets.max_payload_bytes !== "number" || typeof budgets.max_hook_time_ms !== "number") {
      this.deps.diagnostics.inc("extensions_register_invalid", 1);
      return { ok: false, reason: "invalid_budgets" };
    }

    const maxPayloadBytes = clampInt(budgets.max_payload_bytes, 1, this.config.max_payload_bytes);
    const maxHookMs = clampInt(budgets.max_hook_time_ms, 0, this.config.hook_timeout_ms);
    if (maxPayloadBytes <= 0) {
      this.deps.diagnostics.inc("extensions_register_invalid", 1);
      return { ok: false, reason: "invalid_payload_budget" };
    }

    const hooks = module.hooks ?? {};
    if (typeof hooks.buildPayload !== "function") {
      this.deps.diagnostics.inc("extensions_register_invalid", 1);
      return { ok: false, reason: "missing_build_payload" };
    }

    const required = normalizeStringArray(module.required_capabilities, 64);
    const registered: RegisteredModule = {
      id,
      version: typeof module.version === "string" ? module.version : undefined,
      collection_tiers: tiers,
      required_capabilities: required,
      budgets: { max_payload_bytes: maxPayloadBytes, max_hook_time_ms: maxHookMs },
      hooks
    };

    this.modules.set(id, registered);
    const initOk = this.runHook(registered, "init");
    if (!initOk) {
      this.modules.delete(id);
      this.deps.diagnostics.inc("extensions_register_failed", 1);
      return { ok: false, reason: "init_failed" };
    }

    if (this.sdkStarted && this.config.enabled) {
      this.runHook(registered, "start");
    }

    this.deps.diagnostics.inc("extensions_registered", 1);
    return { ok: true };
  }

  buildTelemetry(): Record<string, unknown> | undefined {
    if (!this.config.enabled || !this.modules.size) return undefined;
    if (!this.deps.privacy.isCollectionAllowed()) {
      this.deps.diagnostics.inc("extensions_blocked_by_consent", 1);
      return undefined;
    }

    const tier = this.deps.privacy.getCollectionTier();
    const caps = this.deps.getCapabilities();
    const out: Record<string, unknown> = {};
    let totalBytes = 0;

    for (const module of this.modules.values()) {
      if (!module.collection_tiers.includes(tier)) {
        this.deps.diagnostics.inc("extensions_skipped_tier", 1);
        continue;
      }
      if (!capabilitiesSatisfied(caps, module.required_capabilities)) {
        this.deps.diagnostics.inc("extensions_skipped_capabilities", 1);
        continue;
      }

      const payload = this.runBuild(module);
      if (!payload) continue;
      const bytes = utf8ByteLength(payload.serialized);
      if (bytes > module.budgets.max_payload_bytes) {
        this.deps.diagnostics.inc("extensions_payload_too_large", 1);
        continue;
      }
      if (totalBytes + bytes > this.config.max_payload_bytes) {
        this.deps.diagnostics.inc("extensions_payload_budget_exceeded", 1);
        continue;
      }

      out[module.id] = payload.value;
      totalBytes += bytes;
    }

    if (!Object.keys(out).length) return undefined;
    return out;
  }

  private startModules(): void {
    if (this.modulesRunning) return;
    this.modulesRunning = true;
    for (const module of this.modules.values()) {
      this.runHook(module, "start");
    }
  }

  private stopModules(): void {
    if (!this.modulesRunning) return;
    for (const module of this.modules.values()) {
      this.runHook(module, "stop");
    }
    this.modulesRunning = false;
  }

  private runHook(module: RegisteredModule, hook: Exclude<HookName, "buildPayload">): boolean {
    const fn = module.hooks?.[hook];
    if (typeof fn !== "function") return true;
    const startedAt = nowMs();
    try {
      const res = fn(this.buildContext());
      if (isPromiseLike(res)) {
        this.deps.diagnostics.inc("extensions_hook_invalid", 1);
        return false;
      }
      const elapsed = nowMs() - startedAt;
      if (elapsed > module.budgets.max_hook_time_ms) {
        this.deps.diagnostics.inc("extensions_hook_timeout", 1);
        return false;
      }
      return true;
    } catch {
      this.deps.diagnostics.inc("extensions_hook_error", 1);
      return false;
    }
  }

  private runBuild(
    module: RegisteredModule
  ): { value: Record<string, unknown>; serialized: string } | undefined {
    const fn = module.hooks.buildPayload;
    if (typeof fn !== "function") return undefined;

    const startedAt = nowMs();
    let raw: unknown;
    try {
      raw = fn(this.buildContext());
      if (isPromiseLike(raw)) {
        this.deps.diagnostics.inc("extensions_hook_invalid", 1);
        return undefined;
      }
    } catch {
      this.deps.diagnostics.inc("extensions_hook_error", 1);
      return undefined;
    }
    const elapsed = nowMs() - startedAt;
    if (elapsed > module.budgets.max_hook_time_ms) {
      this.deps.diagnostics.inc("extensions_hook_timeout", 1);
      return undefined;
    }
    if (!raw || typeof raw !== "object") return undefined;

    const sanitized = sanitizeValue(raw, 0);
    if (!sanitized || typeof sanitized !== "object" || Array.isArray(sanitized)) {
      this.deps.diagnostics.inc("extensions_payload_invalid", 1);
      return undefined;
    }
    if (!Object.keys(sanitized as Record<string, unknown>).length) return undefined;

    let serialized: string;
    try {
      serialized = JSON.stringify(sanitized);
    } catch {
      this.deps.diagnostics.inc("extensions_payload_invalid", 1);
      return undefined;
    }

    return { value: sanitized as Record<string, unknown>, serialized };
  }

  private buildContext(): KbioExtensionContext {
    const identity = this.deps.identity.getSnapshot();
    const consent = this.deps.privacy.getConsentSnapshot();
    return {
      sdk: { ...this.deps.sdk },
      identity: { ...identity, user: identity.user ? { ...identity.user } : undefined },
      privacy: { consent_state: consent.state, collection_tier: this.deps.privacy.getCollectionTier() },
      capabilities: this.deps.getCapabilities(),
      page_path: this.deps.getPagePath(),
      now_ms: Date.now()
    };
  }
}

function clampInt(value: number, min: number, max: number): number {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function normalizeTierList(list: CollectionTier[] | undefined): CollectionTier[] {
  if (!Array.isArray(list)) return [];
  const out = new Set<CollectionTier>();
  for (const item of list) {
    if (item === "minimal" || item === "standard" || item === "extended") out.add(item);
  }
  return Array.from(out);
}

function normalizeStringArray(value: unknown, maxLen: number): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    if (trimmed.length > maxLen) continue;
    out.push(trimmed);
  }
  return out;
}

function capabilitiesSatisfied(caps: CapabilitySnapshot | undefined, required: string[]): boolean {
  if (!required.length) return true;
  if (!caps) return false;
  for (const path of required) {
    if (!isCapabilityAvailable(caps, path)) return false;
  }
  return true;
}

function isCapabilityAvailable(caps: CapabilitySnapshot, path: string): boolean {
  const value = resolvePath(caps as any, path);
  if (typeof value === "boolean") return value;
  if (value && typeof value === "object" && "available" in value) return Boolean((value as any).available);
  return false;
}

function resolvePath(obj: Record<string, unknown>, path: string): unknown {
  const parts = path.split(".").filter(Boolean);
  let current: any = obj;
  for (const part of parts) {
    if (!current || typeof current !== "object") return undefined;
    current = current[part];
  }
  return current;
}

function sanitizeValue(value: unknown, depth: number): unknown | undefined {
  if (depth > MAX_PAYLOAD_DEPTH) return undefined;
  if (value === null) return null;
  if (typeof value === "string") return value.length > MAX_STRING ? value.slice(0, MAX_STRING) : value;
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  if (typeof value === "boolean") return value;
  if (typeof value === "bigint") return Number(value);
  if (Array.isArray(value)) {
    const out: unknown[] = [];
    for (const item of value.slice(0, MAX_ARRAY)) {
      const next = sanitizeValue(item, depth + 1);
      if (next !== undefined) out.push(next);
    }
    return out;
  }
  if (!isPlainObject(value)) return undefined;
  const out: Record<string, unknown> = {};
  let count = 0;
  for (const [k, v] of Object.entries(value)) {
    if (count >= MAX_KEYS) break;
    if (!k || PROHIBITED_KEYS.has(k)) continue;
    const next = sanitizeValue(v, depth + 1);
    if (next === undefined) continue;
    out[k] = next;
    count += 1;
  }
  return out;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object") return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function nowMs(): number {
  if (typeof performance !== "undefined" && typeof performance.now === "function") return performance.now();
  return Date.now();
}

function isPromiseLike(value: unknown): value is Promise<unknown> {
  if (!value || (typeof value !== "object" && typeof value !== "function")) return false;
  return typeof (value as any).then === "function";
}
