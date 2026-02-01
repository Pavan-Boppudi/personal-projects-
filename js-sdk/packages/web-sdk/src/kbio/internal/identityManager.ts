import { DEVICE_ID_STORAGE_KEY } from "../constants";
import type { IdentifyInput } from "../types";
import { hasLocalStorage, localStorageGet, localStorageRemove, localStorageSet } from "./storage";
import { uuidV4 } from "./uuid";

export interface IdentitySnapshot {
  device_id: string;
  session_id: string;
  session_pulse: number;
  user?: IdentifyInput;
}

export class IdentityManager {
  private readonly storage: IdentityStorage;
  private deviceId: string;
  private sessionId: string;
  private sessionPulse = 0;
  private user?: IdentifyInput;
  private memoryStore = new Map<string, string>();

  constructor(opts?: { storage?: "localstorage" | "memory" }) {
    this.storage = this.selectStorage(opts?.storage ?? "localstorage");
    this.deviceId = this.loadOrCreateDeviceId();
    this.sessionId = uuidV4();
  }

  getSnapshot(): IdentitySnapshot {
    return {
      device_id: this.deviceId,
      session_id: this.sessionId,
      session_pulse: this.sessionPulse,
      user: this.user && (this.user.user_id_hash || this.user.user_handle_hash) ? { ...this.user } : undefined
    };
  }

  getDeviceId(): string {
    return this.deviceId;
  }

  getStorageType(): "localstorage" | "memory" {
    return this.storage.type;
  }

  nextPulse(): number {
    if (this.sessionPulse >= Number.MAX_SAFE_INTEGER) {
      this.sessionPulse = 0;
    }
    this.sessionPulse += 1;
    return this.sessionPulse;
  }

  identify(input: IdentifyInput): void {
    this.user = {
      user_id_hash: input.user_id_hash,
      user_handle_hash: input.user_handle_hash
    };
  }

  clearIdentity(): void {
    this.user = undefined;
  }

  setDeviceIdFromPeer(deviceId: string): boolean {
    if (!deviceId || typeof deviceId !== "string") return false;
    if (deviceId.length > 128) return false;
    if (this.storage.type === "localstorage") return false;
    if (this.deviceId === deviceId) return true;
    this.deviceId = deviceId;
    this.storage.set(DEVICE_ID_STORAGE_KEY, deviceId);
    return true;
  }

  async reset(clearDeviceId: boolean): Promise<void> {
    if (clearDeviceId) {
      this.storage.remove(DEVICE_ID_STORAGE_KEY);
      this.deviceId = uuidV4();
      this.storage.set(DEVICE_ID_STORAGE_KEY, this.deviceId);
    } else {
      this.deviceId = this.loadOrCreateDeviceId();
    }
    this.sessionId = uuidV4();
    this.sessionPulse = 0;
    this.user = undefined;
  }

  private loadOrCreateDeviceId(): string {
    const existing = this.storage.get(DEVICE_ID_STORAGE_KEY);
    if (existing && typeof existing === "string") return existing;
    const id = uuidV4();
    this.storage.set(DEVICE_ID_STORAGE_KEY, id);
    return id;
  }

  clearPersistedDeviceId(): void {
    this.storage.remove(DEVICE_ID_STORAGE_KEY);
  }

  private selectStorage(preferred: "localstorage" | "memory"): IdentityStorage {
    if (preferred === "localstorage" && hasLocalStorage()) {
      return {
        type: "localstorage",
        get: (key) => localStorageGet(key),
        set: (key, value) => localStorageSet(key, value),
        remove: (key) => localStorageRemove(key)
      };
    }
    return {
      type: "memory",
      get: (key) => this.memoryStore.get(key) ?? null,
      set: (key, value) => {
        this.memoryStore.set(key, value);
        return true;
      },
      remove: (key) => {
        this.memoryStore.delete(key);
        return true;
      }
    };
  }
}

interface IdentityStorage {
  type: "localstorage" | "memory";
  get(key: string): string | null;
  set(key: string, value: string): boolean;
  remove(key: string): boolean;
}
