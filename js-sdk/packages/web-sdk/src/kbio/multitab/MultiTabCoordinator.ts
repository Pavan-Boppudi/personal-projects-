import type { ResolvedConfig } from "../internal/config";
import type { DiagnosticsManager } from "../internal/diagnosticsManager";
import type { IdentityManager } from "../internal/identityManager";
import type { MultiTabChannel, MultiTabRole } from "../types";
import { hasLocalStorage } from "../internal/storage";
import { nowIso } from "../internal/time";
import { uuidV4 } from "../internal/uuid";

type MultiTabConfig = ResolvedConfig["multitab"];

type Lease = {
  leader_id: string;
  expires_at_ms: number;
  updated_at_ms: number;
  visible: boolean;
};

export type MultiTabState = {
  isLeader: boolean;
  role: MultiTabRole;
  channel: MultiTabChannel;
  backoff: boolean;
  visibility_state: "visible" | "hidden" | "prerender" | "unknown";
};

const STORAGE_KEY = "kbio_leader_lease_v1";
const DEVICE_ID_MAX_LEN = 128;
const DEVICE_ID_REQUEST_TIMEOUT_MS = 800;

export class MultiTabCoordinator {
  private readonly tabId = uuidV4();
  private config: MultiTabConfig;
  private identityStorageBlocked: boolean;
  private bc?: BroadcastChannel;
  private channel: MultiTabChannel = "none";
  private role: MultiTabRole = "none";
  private lease?: Lease;
  private isLeader = true;
  private lastRoleChangeAt?: string;
  private visibilityState: "visible" | "hidden" | "prerender" | "unknown" = "unknown";
  private lastVisibilityChangeAt?: string;
  private lastStateKey?: string;

  private initialized = false;
  private timers: {
    tick?: ReturnType<typeof setInterval>;
    claim?: ReturnType<typeof setTimeout>;
    visibility?: ReturnType<typeof setTimeout>;
    deviceIdTimeout?: ReturnType<typeof setTimeout>;
  } = {};
  private lastRenewAtMs = 0;
  private lastStorageWriteAtMs = 0;
  private lastDeviceIdRequestAtMs = 0;
  private deviceIdRequestPending = false;

  private counters: Record<string, number> = {};
  private reasons = new Set<string>();
  private onStateChange?: (state: MultiTabState) => void;

  constructor(
    config: MultiTabConfig,
    private readonly deps: {
      diagnostics: DiagnosticsManager;
      identity: IdentityManager;
      identityStorageBlocked: boolean;
    }
  ) {
    this.config = config;
    this.identityStorageBlocked = deps.identityStorageBlocked;
  }

  applyConfig(config: MultiTabConfig, opts?: { identityStorageBlocked?: boolean }): void {
    const wasEnabled = this.config.enabled;
    this.config = config;
    if (opts?.identityStorageBlocked !== undefined) this.identityStorageBlocked = opts.identityStorageBlocked;
    if (!this.initialized) {
      this.emitDiagnostics();
      return;
    }

    if (wasEnabled && !config.enabled) {
      this.addReason("MULTITAB_DISABLED_BY_CONFIG");
      this.stopCoordination();
    } else if (!wasEnabled && config.enabled) {
      this.activateCoordination();
    } else if (config.enabled) {
      this.restartTimers();
    }
    this.emitDiagnostics();
  }

  start(onStateChange: (state: MultiTabState) => void): void {
    this.inc("multitab.init_calls");
    if (this.initialized) {
      this.inc("multitab.init_noops");
      return;
    }
    this.initialized = true;
    this.onStateChange = onStateChange;
    this.visibilityState = getVisibilityState();
    this.lastVisibilityChangeAt = nowIso();
    this.attachListeners();

    if (this.config.enabled) {
      this.activateCoordination();
    } else {
      this.addReason("MULTITAB_DISABLED_BY_CONFIG");
      this.setFallbackState("none");
    }
    this.emitDiagnostics();
  }

  stop(): void {
    this.inc("multitab.teardown_calls");
    if (!this.initialized) return;
    this.releaseLease("stop");
    this.stopCoordination();
    this.detachListeners();
    this.onStateChange = undefined;
    this.initialized = false;
    this.emitDiagnostics();
  }

  getState(): MultiTabState {
    return {
      isLeader: this.isLeader,
      role: this.role,
      channel: this.channel,
      backoff: this.shouldBackoff(),
      visibility_state: this.visibilityState
    };
  }

  private activateCoordination(): void {
    if (!this.initialized || !this.config.enabled) return;
    this.reasons.clear();

    const channel = this.pickChannel();
    this.channel = channel;
    if (channel === "none") {
      this.inc("multitab.fallback_used");
      this.setFallbackState("none");
      return;
    }

    if (channel === "broadcast_channel") {
      this.openBroadcastChannel();
    }
    if (this.channel === "storage_event") {
      this.lease = this.readLeaseFromStorage();
    }

    this.restartTimers();
    this.updateRoleFromLease();
    this.maybeRequestDeviceId();
  }

  private stopCoordination(): void {
    this.stopTimers();
    this.closeBroadcastChannel();
    this.lease = undefined;
    this.deviceIdRequestPending = false;
    if (!this.config.enabled) {
      this.setFallbackState("none");
    }
  }

  private pickChannel(): MultiTabChannel {
    if (typeof window === "undefined") {
      this.addReason("COORDINATION_UNAVAILABLE");
      return "none";
    }
    const bcAvailable = isBroadcastChannelAvailable();
    if (bcAvailable) return "broadcast_channel";
    this.addReason("BROADCAST_CHANNEL_UNAVAILABLE");
    if (hasLocalStorage()) return "storage_event";
    this.addReason("STORAGE_BLOCKED");
    return "none";
  }

  private openBroadcastChannel(): void {
    if (this.bc) return;
    try {
      this.bc = new BroadcastChannel("kbio");
      this.bc.addEventListener("message", this.onBroadcastMessage);
    } catch {
      this.bc = undefined;
      this.addReason("BROADCAST_CHANNEL_UNAVAILABLE");
      if (hasLocalStorage()) {
        this.channel = "storage_event";
      } else {
        this.channel = "none";
        this.inc("multitab.fallback_used");
        this.setFallbackState("none");
      }
    }
  }

  private closeBroadcastChannel(): void {
    if (!this.bc) return;
    try {
      this.bc.removeEventListener("message", this.onBroadcastMessage);
      this.bc.close();
    } catch {
      // ignore
    }
    this.bc = undefined;
  }

  private attachListeners(): void {
    if (typeof window === "undefined") return;
    window.addEventListener("pagehide", this.onPageHide);
    window.addEventListener("pageshow", this.onPageShow);
    window.addEventListener("visibilitychange", this.onVisibilityChange);
    window.addEventListener("storage", this.onStorageEvent);
  }

  private detachListeners(): void {
    if (typeof window === "undefined") return;
    window.removeEventListener("pagehide", this.onPageHide);
    window.removeEventListener("pageshow", this.onPageShow);
    window.removeEventListener("visibilitychange", this.onVisibilityChange);
    window.removeEventListener("storage", this.onStorageEvent);
  }

  private restartTimers(): void {
    this.stopTimers();
    if (!this.config.enabled || this.channel === "none") return;
    const tickEvery = Math.max(500, Math.min(this.config.renew_interval_ms, 2000));
    this.timers.tick = setInterval(() => this.tick(), tickEvery);
    this.tick();
  }

  private stopTimers(): void {
    if (this.timers.tick) clearInterval(this.timers.tick);
    if (this.timers.claim) clearTimeout(this.timers.claim);
    if (this.timers.visibility) clearTimeout(this.timers.visibility);
    if (this.timers.deviceIdTimeout) clearTimeout(this.timers.deviceIdTimeout);
    this.timers = {};
  }

  private tick(): void {
    if (!this.config.enabled) return;
    const now = Date.now();

    if (this.channel === "storage_event") {
      const lease = this.readLeaseFromStorage();
      if (lease && this.shouldAcceptLease(lease)) this.lease = lease;
    }

    if (this.shouldRelinquishOnHidden()) {
      if (this.isLeader) {
        this.releaseLease("hidden");
        this.updateRoleFromLease();
        return;
      }
    }

    if (this.isLeader) {
      const renewInterval = this.getRenewIntervalMs();
      if (now - this.lastRenewAtMs >= renewInterval) {
        this.renewLease();
      }
      return;
    }

    if (!this.lease || this.lease.expires_at_ms <= now) {
      this.scheduleClaim();
    }
    this.updateRoleFromLease();
  }

  private scheduleClaim(): void {
    if (this.timers.claim) return;
    const jitter = this.getClaimJitterMs();
    const delay = jitter > 0 ? Math.floor(Math.random() * jitter) : 0;
    this.timers.claim = setTimeout(() => {
      this.timers.claim = undefined;
      this.tryClaimLease();
    }, delay);
  }

  private tryClaimLease(): void {
    if (!this.config.enabled || this.channel === "none") return;
    const now = Date.now();
    if (this.lease && this.lease.expires_at_ms > now) return;
    const lease: Lease = {
      leader_id: this.tabId,
      expires_at_ms: now + this.config.lease_ttl_ms,
      updated_at_ms: now,
      visible: this.visibilityState === "visible"
    };
    this.lease = lease;
    this.lastRenewAtMs = now;
    this.inc("multitab.elections");
    this.writeLease(lease, "claim");
    this.updateRoleFromLease();
  }

  private renewLease(): void {
    if (!this.isLeader || !this.lease) return;
    const now = Date.now();
    const next: Lease = {
      leader_id: this.tabId,
      expires_at_ms: now + this.config.lease_ttl_ms,
      updated_at_ms: now,
      visible: this.visibilityState === "visible"
    };
    this.lease = next;
    this.lastRenewAtMs = now;
    this.inc("multitab.lease_renewals");
    this.writeLease(next, "renew");
    this.updateRoleFromLease();
  }

  private releaseLease(reason: string): void {
    if (!this.lease || this.lease.leader_id !== this.tabId) return;
    if (this.channel === "storage_event") {
      this.deleteLeaseFromStorage();
    } else if (this.channel === "broadcast_channel") {
      this.postMessage({ type: "lease_release", leader_id: this.tabId, reason });
    }
    this.lease = undefined;
    this.updateRoleFromLease();
  }

  private updateRoleFromLease(): void {
    const nextRole = this.computeRole();
    if (nextRole !== this.role) {
      this.role = nextRole;
      this.lastRoleChangeAt = nowIso();
    }
    const leaderNow = this.role === "leader" || this.role === "none";
    if (leaderNow !== this.isLeader) this.isLeader = leaderNow;
    this.emitState();
    this.emitDiagnostics();
  }

  private computeRole(): MultiTabRole {
    if (!this.config.enabled || this.channel === "none") return "none";
    const now = Date.now();
    if (!this.lease || this.lease.expires_at_ms <= now) return "follower";
    return this.lease.leader_id === this.tabId ? "leader" : "follower";
  }

  private shouldRelinquishOnHidden(): boolean {
    return this.config.hidden_policy === "relinquish" && this.visibilityState === "hidden";
  }

  private shouldBackoff(): boolean {
    return this.config.hidden_policy === "backoff" && this.visibilityState === "hidden";
  }

  private getRenewIntervalMs(): number {
    const base = this.config.renew_interval_ms;
    if (!this.shouldBackoff()) return base;
    return Math.max(base, base * this.config.hidden_backoff_multiplier);
  }

  private getClaimJitterMs(): number {
    const base = this.config.claim_jitter_ms;
    if (!this.config.visibility_preference) return base;
    if (this.visibilityState === "visible") return base;
    return Math.max(base, base * 2);
  }

  private writeLease(lease: Lease, source: "claim" | "renew"): void {
    if (this.channel === "broadcast_channel") {
      this.postMessage({ type: "lease", lease, source });
      return;
    }
    if (this.channel !== "storage_event") return;
    const now = Date.now();
    if (now - this.lastStorageWriteAtMs < 300) {
      this.inc("multitab.duplicate_timer_prevented");
      return;
    }
    try {
      const payload = JSON.stringify(lease);
      window.localStorage.setItem(STORAGE_KEY, payload);
      this.lastStorageWriteAtMs = now;
      this.inc("multitab.storage_lease_writes");
    } catch {
      this.inc("multitab.storage_errors");
      this.addReason("STORAGE_BLOCKED");
      this.channel = "none";
      this.inc("multitab.fallback_used");
      this.setFallbackState("none");
    }
  }

  private readLeaseFromStorage(): Lease | undefined {
    if (this.channel !== "storage_event") return undefined;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return undefined;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return undefined;
      if (typeof parsed.leader_id !== "string" || typeof parsed.expires_at_ms !== "number") return undefined;
      return {
        leader_id: parsed.leader_id,
        expires_at_ms: parsed.expires_at_ms,
        updated_at_ms: typeof parsed.updated_at_ms === "number" ? parsed.updated_at_ms : parsed.expires_at_ms,
        visible: parsed.visible === true
      };
    } catch {
      this.inc("multitab.storage_errors");
      this.addReason("STORAGE_BLOCKED");
      this.channel = "none";
      this.inc("multitab.fallback_used");
      this.setFallbackState("none");
      return undefined;
    }
  }

  private deleteLeaseFromStorage(): void {
    if (this.channel !== "storage_event") return;
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      this.inc("multitab.storage_errors");
      this.addReason("STORAGE_BLOCKED");
    }
  }

  private maybeRequestDeviceId(): void {
    if (!this.config.device_id_sharing) return;
    if (!this.identityStorageBlocked) return;
    if (this.channel !== "broadcast_channel") {
      this.addReason("DEVICE_ID_COORD_UNAVAILABLE");
      this.emitDiagnostics();
      return;
    }
    const now = Date.now();
    if (this.deviceIdRequestPending || now - this.lastDeviceIdRequestAtMs < DEVICE_ID_REQUEST_TIMEOUT_MS) return;
    this.deviceIdRequestPending = true;
    this.lastDeviceIdRequestAtMs = now;
    this.inc("multitab.device_id_requested");
    this.postMessage({ type: "device_id_request", from_id: this.tabId });
    if (this.timers.deviceIdTimeout) clearTimeout(this.timers.deviceIdTimeout);
    this.timers.deviceIdTimeout = setTimeout(() => {
      this.deviceIdRequestPending = false;
      this.addReason("DEVICE_ID_PROVIDER_MISSING");
      this.emitDiagnostics();
    }, DEVICE_ID_REQUEST_TIMEOUT_MS);
  }

  private onBroadcastMessage = (event: MessageEvent): void => {
    try {
      const data = event?.data;
      if (!data || typeof data !== "object") return;
      const type = data.type;
      if (type === "lease") {
        const lease = sanitizeLease(data.lease);
        if (!lease || lease.leader_id === this.tabId) return;
        if (this.shouldAcceptLease(lease)) {
          if (this.role === "leader") this.inc("multitab.lease_conflicts");
          this.lease = lease;
          this.updateRoleFromLease();
        }
        return;
      }
      if (type === "lease_release") {
        if (data.leader_id && this.lease?.leader_id === data.leader_id) {
          this.lease = undefined;
          this.updateRoleFromLease();
        }
        return;
      }
      if (type === "device_id_request") {
        this.handleDeviceIdRequest(data);
        return;
      }
      if (type === "device_id_response") {
        this.handleDeviceIdResponse(data);
      }
    } catch {
      this.inc("multitab.broadcast_errors");
    }
  };

  private handleDeviceIdRequest(data: any): void {
    if (!this.config.device_id_sharing) return;
    if (!data?.from_id || data.from_id === this.tabId) return;
    if (this.deps.identity.getStorageType() !== "localstorage") return;
    const deviceId = this.deps.identity.getDeviceId();
    if (!deviceId || deviceId.length > DEVICE_ID_MAX_LEN) return;
    this.postMessage({ type: "device_id_response", to_id: data.from_id, device_id: deviceId });
  }

  private handleDeviceIdResponse(data: any): void {
    if (!this.deviceIdRequestPending) return;
    if (!data?.to_id || data.to_id !== this.tabId) return;
    const deviceId = typeof data.device_id === "string" ? data.device_id : "";
    if (!deviceId || deviceId.length > DEVICE_ID_MAX_LEN) {
      this.inc("multitab.device_id_invalid");
      return;
    }
    const ok = this.deps.identity.setDeviceIdFromPeer(deviceId);
    if (ok) {
      this.deviceIdRequestPending = false;
      if (this.timers.deviceIdTimeout) clearTimeout(this.timers.deviceIdTimeout);
      this.inc("multitab.device_id_received");
    } else {
      this.inc("multitab.device_id_invalid");
    }
    this.emitDiagnostics();
  }

  private shouldAcceptLease(candidate: Lease): boolean {
    const now = Date.now();
    if (!this.lease || this.lease.expires_at_ms <= now) return true;
    if (candidate.expires_at_ms > this.lease.expires_at_ms) return true;
    if (candidate.expires_at_ms === this.lease.expires_at_ms) {
      return candidate.leader_id < this.lease.leader_id;
    }
    return false;
  }

  private onStorageEvent = (event: StorageEvent): void => {
    if (!this.config.enabled || this.channel !== "storage_event") return;
    try {
      if (event.key !== STORAGE_KEY) return;
      this.inc("multitab.storage_events_seen");
      const lease = sanitizeLease(event.newValue ? JSON.parse(event.newValue) : undefined);
      if (lease && this.shouldAcceptLease(lease)) {
        this.lease = lease;
        this.updateRoleFromLease();
      }
    } catch {
      this.inc("multitab.storage_errors");
    }
  };

  private onPageHide = (): void => {
    if (!this.config.enabled) return;
    this.releaseLease("pagehide");
    this.stopTimers();
  };

  private onPageShow = (event: PageTransitionEvent): void => {
    if (!this.config.enabled) return;
    if (!event?.persisted) return;
    this.inc("multitab.bfcache_restore");
    this.stopCoordination();
    this.inc("multitab.bfcache_reinit");
    this.activateCoordination();
  };

  private onVisibilityChange = (): void => {
    if (!this.config.enabled) return;
    if (this.timers.visibility) clearTimeout(this.timers.visibility);
    const delay = this.config.visibility_hysteresis_ms;
    this.timers.visibility = setTimeout(() => {
      this.visibilityState = getVisibilityState();
      this.lastVisibilityChangeAt = nowIso();
      this.emitDiagnostics();
      this.tick();
    }, delay);
  };

  private setFallbackState(channel: MultiTabChannel): void {
    this.channel = channel;
    if (channel === "none" && this.role !== "none") {
      this.role = "none";
      this.lastRoleChangeAt = nowIso();
    }
    this.isLeader = true;
    this.emitState();
    this.emitDiagnostics();
  }

  private postMessage(message: Record<string, unknown>): void {
    try {
      this.bc?.postMessage(message);
    } catch {
      this.inc("multitab.broadcast_errors");
    }
  }

  private emitState(): void {
    if (!this.onStateChange) return;
    const state = this.getState();
    const key = `${state.isLeader}:${state.role}:${state.channel}:${state.backoff}:${state.visibility_state}`;
    if (key === this.lastStateKey) return;
    this.lastStateKey = key;
    this.onStateChange(state);
  }

  private emitDiagnostics(): void {
    this.deps.diagnostics.setMultitab({
      enabled: this.config.enabled,
      role: this.role,
      channel: this.channel,
      lease_expires_at_ms: this.lease?.expires_at_ms ?? null,
      last_role_change_at: this.lastRoleChangeAt,
      visibility_state: this.visibilityState,
      visibility_preference_enabled: this.config.visibility_preference,
      last_visibility_change_at: this.lastVisibilityChangeAt,
      counters: { ...this.counters },
      reasons: this.reasons.size ? Array.from(this.reasons) : undefined
    });
  }

  private inc(name: string): void {
    this.counters[name] = (this.counters[name] ?? 0) + 1;
    this.emitDiagnostics();
  }

  private addReason(reason: string): void {
    this.reasons.add(reason);
  }
}

function getVisibilityState(): "visible" | "hidden" | "prerender" | "unknown" {
  if (typeof document === "undefined") return "unknown";
  const state = document.visibilityState;
  if (state === "visible" || state === "hidden" || state === "prerender") return state;
  return "unknown";
}

function isBroadcastChannelAvailable(): boolean {
  try {
    if (typeof BroadcastChannel === "undefined") return false;
    const probe = new BroadcastChannel("kbio_probe");
    probe.close();
    return true;
  } catch {
    return false;
  }
}

function sanitizeLease(input: any): Lease | undefined {
  if (!input || typeof input !== "object") return undefined;
  if (typeof input.leader_id !== "string") return undefined;
  if (typeof input.expires_at_ms !== "number") return undefined;
  const updatedAt = typeof input.updated_at_ms === "number" ? input.updated_at_ms : input.expires_at_ms;
  return {
    leader_id: input.leader_id,
    expires_at_ms: input.expires_at_ms,
    updated_at_ms: updatedAt,
    visible: input.visible === true
  };
}
