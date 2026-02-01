import type { MissingSignal, MissingSignalReason } from "./missingSignals";
import { safeCall, safeCallAsync } from "./safeApi";

export type CapabilityFlag = { available: boolean; reason?: MissingSignalReason };

export interface CapabilitySnapshot {
  env: {
    browser: boolean;
    secure_context: boolean;
    device_class: "desktop" | "mobile" | "tablet" | "unknown";
    browser_name?: string;
    browser_version?: string;
    platform?: string;
    ua_ch: boolean;
  };
  storage: {
    local_storage: CapabilityFlag;
    session_storage: CapabilityFlag;
    indexed_db: CapabilityFlag;
    cookies: CapabilityFlag;
  };
  graphics: {
    canvas_2d: CapabilityFlag;
    webgl: CapabilityFlag;
    webgl2: CapabilityFlag;
  };
  audio: {
    audio_context: CapabilityFlag;
    offline_audio: CapabilityFlag;
  };
  network: {
    fetch: CapabilityFlag;
    beacon: CapabilityFlag;
    resource_timing: CapabilityFlag;
    connection_api: CapabilityFlag;
    webrtc: CapabilityFlag;
  };
  input: {
    keyboard: CapabilityFlag;
    pointer: CapabilityFlag;
    touch: CapabilityFlag;
  };
  computed_at_ms: number;
}

export async function detectCapabilities(opts?: { timeoutMs?: number }): Promise<{ capabilities: CapabilitySnapshot; missing_signals: MissingSignal[] }> {
  const timeoutMs = Math.max(0, Math.floor(opts?.timeoutMs ?? 150));
  const isBrowser = typeof window !== "undefined";
  const hasDocument = typeof document !== "undefined";
  const hasNavigator = typeof navigator !== "undefined";
  const isSecureContext = isBrowser ? (window as any).isSecureContext === true : false;

  const missing: MissingSignal[] = [];

  const localStorageFlag = probeStorage("localStorage");
  const sessionStorageFlag = probeStorage("sessionStorage");
  const indexedDbFlag = await probeIndexedDb(timeoutMs);

  const cookieEnabled = safeCall(() => (navigator as any).cookieEnabled === true, hasNavigator);
  const cookiesFlag: CapabilityFlag = cookieEnabled.ok
    ? cookieEnabled.value === true
      ? { available: true }
      : { available: false, reason: "UNAVAILABLE_OR_BLOCKED" }
    : { available: false, reason: cookieEnabled.reason };

  const canvas2d = flagFromBoolean(hasDocument && typeof (globalThis as any).CanvasRenderingContext2D !== "undefined");
  const webgl = flagFromBoolean(hasDocument && typeof (globalThis as any).WebGLRenderingContext !== "undefined");
  const webgl2 = flagFromBoolean(hasDocument && typeof (globalThis as any).WebGL2RenderingContext !== "undefined");
  const audioContext = flagFromBoolean(
    isBrowser && (typeof (globalThis as any).AudioContext !== "undefined" || typeof (globalThis as any).webkitAudioContext !== "undefined")
  );
  const offlineAudio = flagFromBoolean(typeof (globalThis as any).OfflineAudioContext !== "undefined");

  const fetchFlag = flagFromBoolean(typeof fetch !== "undefined");
  const beaconFlag = flagFromBoolean(isBrowser && hasNavigator && "sendBeacon" in navigator);
  const resourceTimingFlag = flagFromBoolean(typeof performance !== "undefined" && typeof performance.getEntriesByType === "function");
  const connectionFlag = flagFromBoolean(hasNavigator && !!((navigator as any).connection || (navigator as any).mozConnection || (navigator as any).webkitConnection));
  const webrtcFlag = flagFromBoolean(typeof (globalThis as any).RTCPeerConnection === "function");

  const pointerFlag = flagFromBoolean(isBrowser && typeof (window as any).PointerEvent === "function");
  const touchFlag = flagFromBoolean(isBrowser && "ontouchstart" in window);
  const keyboardFlag = flagFromBoolean(isBrowser);

  const env = detectEnvironmentHints(hasNavigator);

  const capabilities: CapabilitySnapshot = {
    env: {
      browser: isBrowser,
      secure_context: isSecureContext,
      device_class: env.device_class,
      browser_name: env.browser_name,
      browser_version: env.browser_version,
      platform: env.platform,
      ua_ch: env.ua_ch
    },
    storage: {
      local_storage: localStorageFlag,
      session_storage: sessionStorageFlag,
      indexed_db: indexedDbFlag,
      cookies: cookiesFlag
    },
    graphics: {
      canvas_2d: canvas2d,
      webgl,
      webgl2
    },
    audio: {
      audio_context: audioContext,
      offline_audio: offlineAudio
    },
    network: {
      fetch: fetchFlag,
      beacon: beaconFlag,
      resource_timing: resourceTimingFlag,
      connection_api: connectionFlag,
      webrtc: webrtcFlag
    },
    input: {
      keyboard: keyboardFlag,
      pointer: pointerFlag,
      touch: touchFlag
    },
    computed_at_ms: Date.now()
  };

  pushMissing(missing, "capability.storage.local_storage", localStorageFlag);
  pushMissing(missing, "capability.storage.session_storage", sessionStorageFlag);
  pushMissing(missing, "capability.storage.indexed_db", indexedDbFlag);
  pushMissing(missing, "capability.network.resource_timing", resourceTimingFlag);
  pushMissing(missing, "capability.network.connection_api", connectionFlag);
  pushMissing(missing, "capability.network.webrtc", webrtcFlag);
  pushMissing(missing, "capability.input.pointer", pointerFlag);
  pushMissing(missing, "capability.input.touch", touchFlag);
  pushMissing(missing, "capability.graphics.canvas_2d", canvas2d);
  pushMissing(missing, "capability.graphics.webgl", webgl);

  return { capabilities, missing_signals: missing };
}

function flagFromBoolean(value: boolean): CapabilityFlag {
  return value ? { available: true } : { available: false, reason: "UNAVAILABLE_OR_BLOCKED" };
}

function probeStorage(kind: "localStorage" | "sessionStorage"): CapabilityFlag {
  if (typeof window === "undefined") return { available: false, reason: "UNAVAILABLE_OR_BLOCKED" };
  try {
    const storage = (window as any)[kind];
    if (!storage) return { available: false, reason: "UNAVAILABLE_OR_BLOCKED" };
    const key = `__kbio_${kind}_test__`;
    storage.setItem(key, "1");
    const v = storage.getItem(key);
    storage.removeItem(key);
    if (v !== "1") return { available: false, reason: "UNAVAILABLE_OR_BLOCKED" };
    return { available: true };
  } catch {
    return { available: false, reason: "THREW" };
  }
}

async function probeIndexedDb(timeoutMs: number): Promise<CapabilityFlag> {
  if (typeof window === "undefined") return { available: false, reason: "UNAVAILABLE_OR_BLOCKED" };
  if (!("indexedDB" in window)) return { available: false, reason: "UNAVAILABLE_OR_BLOCKED" };

  const res = await safeCallAsync(
    () =>
      new Promise<CapabilityFlag>((resolve) => {
        const name = "__kbio_idb_probe__";
        let settled = false;
        const settle = (flag: CapabilityFlag) => {
          if (settled) return;
          settled = true;
          resolve(flag);
        };

        try {
          const request = indexedDB.open(name, 1);
          request.onerror = () => settle({ available: false, reason: "UNAVAILABLE_OR_BLOCKED" });
          request.onblocked = () => settle({ available: false, reason: "UNAVAILABLE_OR_BLOCKED" });
          request.onupgradeneeded = () => {
            try {
              request.result.createObjectStore("t");
            } catch {
              // ignore
            }
          };
          request.onsuccess = () => {
            try {
              const db = request.result;
              db.close();
              indexedDB.deleteDatabase(name);
            } catch {
              // ignore
            }
            settle({ available: true });
          };
        } catch {
          settle({ available: false, reason: "THREW" });
        }
      }),
    { available: true, timeoutMs }
  );

  if (res.ok) return res.value;
  return { available: false, reason: res.reason };
}

function pushMissing(list: MissingSignal[], name: string, flag: CapabilityFlag): void {
  if (flag.available) return;
  list.push({ name, reason: flag.reason ?? "UNAVAILABLE_OR_BLOCKED" });
}

function detectEnvironmentHints(hasNavigator: boolean): {
  browser_name?: string;
  browser_version?: string;
  platform?: string;
  device_class: "desktop" | "mobile" | "tablet" | "unknown";
  ua_ch: boolean;
} {
  if (!hasNavigator) return { device_class: "unknown", ua_ch: false };
  const nav: any = navigator;
  const uaData = nav.userAgentData;
  const uaCh = !!uaData && Array.isArray(uaData.brands);

  let browser_name: string | undefined;
  let browser_version: string | undefined;
  if (uaCh) {
    const brands = uaData.brands as Array<{ brand: string; version: string }>;
    const pick = brands.find((b) => b.brand && b.brand !== "Not.A/Brand") ?? brands[0];
    if (pick) {
      browser_name = pick.brand;
      browser_version = pick.version;
    }
  } else {
    const ua = typeof nav.userAgent === "string" ? nav.userAgent : "";
    const match =
      ua.match(/Edg\/(\d+\.?\d*)/) ||
      ua.match(/Chrome\/(\d+\.?\d*)/) ||
      ua.match(/Firefox\/(\d+\.?\d*)/) ||
      ua.match(/Version\/(\d+\.?\d*).*Safari/);
    if (match) {
      const token = match[0];
      if (token.includes("Edg/")) browser_name = "Edge";
      else if (token.includes("Chrome/")) browser_name = "Chrome";
      else if (token.includes("Firefox/")) browser_name = "Firefox";
      else if (token.includes("Version/")) browser_name = "Safari";
      browser_version = match[1];
    }
  }

  let platform: string | undefined;
  if (uaCh && typeof uaData.platform === "string") platform = uaData.platform;
  else if (typeof nav.platform === "string") platform = nav.platform;

  const ua = typeof nav.userAgent === "string" ? nav.userAgent : "";
  const isMobile = uaCh ? uaData.mobile === true : /Mobi|Android|iPhone|iPod/i.test(ua);
  const isTablet = /iPad|Tablet/i.test(ua);
  const device_class = isTablet ? "tablet" : isMobile ? "mobile" : "desktop";

  return { browser_name, browser_version, platform, device_class, ua_ch: uaCh };
}
