import type { DiagnosticsManager } from "../internal/diagnosticsManager";
import type { PrivacyManager } from "../internal/privacyManager";
import type { AppEventTransform } from "../types";

type AppEvent = { name: string; ts_ms: number; props?: Record<string, any> };
type AppEventConfig = {
  allowed_event_names: string[];
  allowed_prop_keys: string[];
  max_events_per_minute: number;
  event_name_prefixes: string[];
  event_name_required_prefix?: string;
  transform?: AppEventTransform;
  transform_timeout_ms: number;
};
type DropReason =
  | "invalid_name"
  | "name_not_allowlisted"
  | "name_prefix_mismatch"
  | "rate_limited"
  | "invalid_props"
  | "sensitive_props"
  | "transform_error"
  | "transform_timeout"
  | "transform_invalid_result";
type TransformResult = { ok: true; name: string; props?: Record<string, unknown> } | { ok: false; reason: DropReason };

const SENSITIVE_KEYS = [
  "email",
  "username",
  "user",
  "password",
  "pass",
  "token",
  "auth",
  "ssn",
  "dob",
  "address",
  "phone"
];

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export class AppEventManager {
  private allowedEventNames: Set<string>;
  private allowedPropKeys: Set<string>;
  private maxPerMinute: number;
  private eventNamePrefixes: string[];
  private requiredEventPrefix?: string;
  private transform?: AppEventTransform;
  private transformTimeoutMs: number;

  private events: AppEvent[] = [];
  private recentTimestamps: number[] = [];
  private droppedEvents = 0;

  constructor(
    input: AppEventConfig,
    private privacy: PrivacyManager,
    private diagnostics: DiagnosticsManager
  ) {
    this.allowedEventNames = new Set(input.allowed_event_names);
    this.allowedPropKeys = new Set(input.allowed_prop_keys);
    this.maxPerMinute = input.max_events_per_minute;
    this.eventNamePrefixes = [...input.event_name_prefixes];
    this.requiredEventPrefix = input.event_name_required_prefix;
    this.transform = input.transform;
    this.transformTimeoutMs = input.transform_timeout_ms;
  }

  applyConfig(input: AppEventConfig): void {
    this.allowedEventNames = new Set(input.allowed_event_names);
    this.allowedPropKeys = new Set(input.allowed_prop_keys);
    this.maxPerMinute = input.max_events_per_minute;
    this.eventNamePrefixes = [...input.event_name_prefixes];
    this.requiredEventPrefix = input.event_name_required_prefix;
    this.transform = input.transform;
    this.transformTimeoutMs = input.transform_timeout_ms;
  }

  setAllowlist(input: { allowed_event_names?: string[]; allowed_prop_keys?: string[] }): void {
    if (Array.isArray(input.allowed_event_names)) this.allowedEventNames = new Set(input.allowed_event_names);
    if (Array.isArray(input.allowed_prop_keys)) this.allowedPropKeys = new Set(input.allowed_prop_keys);
  }

  track(name: string, props?: Record<string, unknown>): void {
    if (!this.privacy.isCollectionAllowed()) return;
    if (typeof name !== "string" || !name.length || name.length > 64) {
      this.recordDrop("invalid_name");
      return;
    }

    if (this.maxPerMinute > 0 && !this.allowRate()) {
      this.recordDrop("rate_limited");
      return;
    }

    const transformed = this.applyTransform(name, props);
    if (!transformed.ok) {
      this.recordDrop(transformed.reason);
      return;
    }

    if (!isValidEventName(transformed.name)) {
      this.recordDrop("invalid_name");
      return;
    }

    if (this.allowedEventNames.size > 0 && !this.allowedEventNames.has(transformed.name)) {
      this.recordDrop("name_not_allowlisted");
      return;
    }

    if (!this.isPrefixAllowed(transformed.name)) {
      this.recordDrop("name_prefix_mismatch");
      return;
    }

    const sanitized = sanitizeProps(transformed.props, this.allowedPropKeys);
    if (!sanitized.ok) {
      this.recordDrop(sanitized.reason);
      return;
    }

    const propsOut = sanitized.props && Object.keys(sanitized.props).length ? sanitized.props : undefined;
    this.events.push({ name: transformed.name, ts_ms: Date.now(), props: propsOut });
    this.diagnostics.inc("app_events_tracked", 1);
  }

  flush(): { events: AppEvent[]; dropped_events: number } | undefined {
    if (!this.events.length && this.droppedEvents === 0) return undefined;
    const out = this.events;
    this.events = [];
    const dropped = this.droppedEvents;
    this.droppedEvents = 0;
    return { events: out, dropped_events: dropped };
  }

  private allowRate(): boolean {
    const now = Date.now();
    const cutoff = now - 60_000;
    this.recentTimestamps = this.recentTimestamps.filter((t) => t >= cutoff);
    if (this.recentTimestamps.length >= this.maxPerMinute) return false;
    this.recentTimestamps.push(now);
    return true;
  }

  private recordDrop(reason: DropReason): void {
    this.diagnostics.inc("app_events_dropped", 1);
    this.diagnostics.inc(`app_events_dropped_${reason}`, 1);
    this.droppedEvents += 1;
  }

  private applyTransform(name: string, props?: Record<string, unknown>): TransformResult {
    if (!this.transform) return { ok: true, name, props };
    if (props === null || (props && (typeof props !== "object" || Array.isArray(props)))) {
      return { ok: false, reason: "invalid_props" };
    }

    const startedAt = nowMs();
    try {
      const baseProps = props ?? {};
      const result = this.transform(name, baseProps);
      const elapsed = nowMs() - startedAt;
      if (elapsed > this.transformTimeoutMs) {
        return { ok: false, reason: "transform_timeout" };
      }

      if (result === undefined) return { ok: true, name, props: baseProps };
      if (!result || typeof result !== "object") return { ok: false, reason: "transform_invalid_result" };
      const nextName = typeof (result as any).name === "string" ? (result as any).name : name;
      const nextProps = (result as any).props !== undefined ? (result as any).props : baseProps;
      return { ok: true, name: nextName, props: nextProps };
    } catch {
      return { ok: false, reason: "transform_error" };
    }
  }

  private isPrefixAllowed(name: string): boolean {
    if (this.requiredEventPrefix) return name.startsWith(this.requiredEventPrefix);
    if (this.eventNamePrefixes.length) return this.eventNamePrefixes.some((prefix) => name.startsWith(prefix));
    return true;
  }
}

function sanitizeProps(
  props: Record<string, unknown> | undefined,
  allowKeys: Set<string>
): { ok: true; props?: Record<string, any> } | { ok: false; reason: DropReason } {
  if (!props) return { ok: true, props: undefined };
  if (typeof props !== "object" || Array.isArray(props) || props === null) return { ok: false, reason: "invalid_props" };

  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(props)) {
    if (typeof k !== "string" || !k.length) continue;
    const lk = k.toLowerCase();
    if (SENSITIVE_KEYS.some((s) => lk.includes(s))) return { ok: false, reason: "sensitive_props" };

    if (allowKeys.size > 0 && !allowKeys.has(k)) continue;

    if (v === null) out[k] = null;
    else if (typeof v === "string") {
      if (v.length > 256) continue;
      if (EMAIL_RE.test(v)) return { ok: false, reason: "sensitive_props" };
      out[k] = v;
    } else if (typeof v === "number" && Number.isFinite(v)) out[k] = v;
    else if (typeof v === "boolean") out[k] = v;
    else if (typeof v === "bigint") out[k] = Number(v);
    else {
      // drop nested objects/arrays/functions
      continue;
    }
  }
  return { ok: true, props: out };
}

function isValidEventName(name: string): boolean {
  return typeof name === "string" && name.length > 0 && name.length <= 64;
}

function nowMs(): number {
  if (typeof performance !== "undefined" && typeof performance.now === "function") return performance.now();
  return Date.now();
}
