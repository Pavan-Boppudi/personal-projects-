import type { PersistedDiagnostics } from "../types";
import type { ResolvedConfig } from "./config";
import { utf8ByteLength } from "./bytes";

type PersistConfig = ResolvedConfig["diagnostics"]["persistence"];
type Persistable = Omit<PersistedDiagnostics, "saved_at" | "expires_at">;

const STORAGE_KEY = "kbio_diagnostics_v1";

export function loadPersistedDiagnostics(
  cfg: PersistConfig
): { ok: true; data: PersistedDiagnostics } | { ok: false; reason: string } | { ok: false; reason: "not_enabled" } {
  if (!cfg.enabled) return { ok: false, reason: "not_enabled" };
  const storage = getStorage(cfg.storage);
  if (!storage) return { ok: false, reason: "storage_unavailable" };
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { ok: false, reason: "missing" };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return { ok: false, reason: "invalid" };
    const savedAtMs = Number((parsed as any).saved_at_ms);
    const ttlMs = Number((parsed as any).ttl_ms);
    const data = (parsed as any).data;
    if (!Number.isFinite(savedAtMs) || !Number.isFinite(ttlMs) || !data) return { ok: false, reason: "invalid" };
    const expiresAtMs = savedAtMs + ttlMs;
    if (Date.now() > expiresAtMs) {
      storage.removeItem(STORAGE_KEY);
      return { ok: false, reason: "expired" };
    }
    return {
      ok: true,
      data: {
        saved_at: new Date(savedAtMs).toISOString(),
        expires_at: new Date(expiresAtMs).toISOString(),
        counters: (data.counters ?? {}) as Record<string, number>,
        last_error: data.last_error,
        recent_error_codes: data.recent_error_codes
      }
    };
  } catch {
    return { ok: false, reason: "blocked" };
  }
}

export function savePersistedDiagnostics(
  cfg: PersistConfig,
  snapshot: Persistable
): { ok: true } | { ok: false; reason: string } | { ok: false; reason: "not_enabled" } {
  if (!cfg.enabled) return { ok: false, reason: "not_enabled" };
  const storage = getStorage(cfg.storage);
  if (!storage) return { ok: false, reason: "storage_unavailable" };
  const payload = {
    saved_at_ms: Date.now(),
    ttl_ms: cfg.ttl_ms,
    data: snapshot
  };
  try {
    const serialized = JSON.stringify(payload);
    if (utf8ByteLength(serialized) > cfg.max_bytes) return { ok: false, reason: "too_large" };
    storage.setItem(STORAGE_KEY, serialized);
    return { ok: true };
  } catch {
    return { ok: false, reason: "blocked" };
  }
}

export function clearPersistedDiagnostics(cfg: PersistConfig): void {
  const storage = getStorage(cfg.storage);
  if (!storage) return;
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

function getStorage(kind: PersistConfig["storage"]): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    const storage = kind === "local" ? window.localStorage : window.sessionStorage;
    if (!storage) return null;
    const key = "__kbio_diag_test__";
    storage.setItem(key, "1");
    storage.removeItem(key);
    return storage;
  } catch {
    return null;
  }
}
