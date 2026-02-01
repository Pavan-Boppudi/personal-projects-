import type { DiagnosticsManager } from "../internal/diagnosticsManager";
import type { PrivacyManager } from "../internal/privacyManager";
import type { ResolvedConfig } from "../internal/config";
import type { MissingSignal } from "../internal/missingSignals";
import { withTimeout } from "../internal/safe";
import { uuidV4 } from "../internal/uuid";
import {
  collectAntiEvasionSignals,
  collectAudioSignals,
  collectBrowserFeatures,
  collectCanvasSignals,
  collectEnvironmentalSignals,
  collectFontSignals,
  collectMediaDeviceSignals,
  collectMonotonicSignals,
  collectScreenHardwareSignals,
  collectStabilitySignals,
  collectWebglSignals
} from "../fingerprint/collectors";
import { FingerprintCache } from "../fingerprint/cache";
import { detectSignalDrift } from "../fingerprint/drift";
import { collectAudioNoiseFloor, collectClockDrift, collectPixelImperfections } from "../fingerprint/hardwareNoise";
import { buildFontList } from "../fingerprint/lists";
import { perfNow, safeJson } from "../fingerprint/utils";
import { runWorkerTask } from "../fingerprint/workerBridge";

type Snapshot = { fingerprint_id: string; signals: any; missing_signals: MissingSignal[] };

export class DeviceCollector {
  private enabled: boolean;
  private tier: ResolvedConfig["privacy"]["collection_tier"];
  private mode: ResolvedConfig["fingerprint"]["mode"];
  private fingerprint: ResolvedConfig["fingerprint"];
  private appId: string;

  private snapshot?: Snapshot;
  private inflight?: Promise<void>;
  private lastCollectedAtMs = 0;
  private revision = 0;

  private cache?: FingerprintCache;
  private cacheReady = false;
  private baseline?: any;

  private disabledCollectors = new Set<string>();
  private failures = new Map<string, number>();

  private hardwareNoiseTasks: {
    clock?: Promise<void>;
    pixel?: Promise<void>;
    audio?: Promise<void>;
  } = {};

  constructor(
    input: { enabled: boolean },
    privacy: PrivacyManager,
    diagnostics: DiagnosticsManager,
    cfg: { fingerprint: ResolvedConfig["fingerprint"]; app_id: string }
  ) {
    this.enabled = input.enabled;
    this.tier = privacy.getCollectionTier();
    this.mode = cfg.fingerprint.mode;
    this.fingerprint = cfg.fingerprint;
    this.appId = cfg.app_id;
    this.privacy = privacy;
    this.diagnostics = diagnostics;
  }

  private readonly privacy: PrivacyManager;
  private readonly diagnostics: DiagnosticsManager;

  applyConfig(
    input: { enabled: boolean },
    tier: ResolvedConfig["privacy"]["collection_tier"],
    fingerprint: ResolvedConfig["fingerprint"],
    appId?: string
  ): void {
    const prevEnabled = this.enabled;
    const prevTier = this.tier;
    const prevMode = this.mode;
    this.enabled = input.enabled;
    this.tier = tier;
    this.mode = fingerprint.mode;
    this.fingerprint = fingerprint;
    if (appId) this.appId = appId;

    if (!this.enabled) {
      this.snapshot = undefined;
      return;
    }
    if (!prevEnabled || prevTier !== tier || prevMode !== this.mode) {
      this.snapshot = undefined;
    }
  }

  async ensureCollected(): Promise<void> {
    if (!this.enabled) return;
    if (!this.privacy.isCollectionAllowed()) return;

    const now = Date.now();
    if (this.snapshot && this.mode !== "continuous") return;
    if (this.mode === "continuous" && this.lastCollectedAtMs && now - this.lastCollectedAtMs < this.fingerprint.sample_interval_ms) {
      return;
    }

    if (this.inflight) return this.inflight;

    if (this.mode === "continuous" && this.snapshot) {
      this.inflight = (async () => {
        const envRes = await withTimeout(collectEnvironmentalSignals(300), 350);
        if (envRes.ok) {
          this.snapshot.signals.environmental = envRes.value;
        }
        if (this.baseline) {
          this.snapshot.signals.drift = detectSignalDrift(this.baseline, this.snapshot.signals);
        }
        this.bumpRevision(this.snapshot.signals);
        this.lastCollectedAtMs = now;
      })().finally(() => {
        this.inflight = undefined;
      });
      return this.inflight;
    }

    this.inflight = (async () => {
      if (this.fingerprint.enable_cache) {
        await this.tryInitCache();
      }

      if (this.fingerprint.enable_cache && this.cacheReady && !this.snapshot) {
        const cached = await this.loadCache();
        if (cached) {
          this.snapshot = cached;
          this.baseline = cached.signals;
          this.lastCollectedAtMs = now;
          return;
        }
      }

      const missing: MissingSignal[] = [];
      const fingerprint_id = `fp_dev_${uuidV4()}`;
      const signals: any = {
        tier1_hardware: {},
        tier2_software: {},
        tier3_monotonic: {},
        tier4_semi_stable: {},
        tier5_volatile: {},
        environmental: {},
        anti_evasion: {},
        hardware_noise: {},
        collection_meta: {}
      };

      const collectorTimings: Record<string, number> = {};
      const errors: string[] = [];
      const warnings: string[] = [];

      const collect = async <T>(
        name: string,
        enabled: boolean,
        timeoutMs: number,
        fn: () => Promise<T> | T
      ): Promise<T | undefined> => {
        if (!enabled) {
          missing.push({ name, reason: "DISABLED_BY_TIER" });
          this.diagnostics.inc(`fp_disabled_tier_${name}`, 1);
          return undefined;
        }
        if (this.disabledCollectors.has(name)) {
          missing.push({ name, reason: "DISABLED_BY_CONFIG" });
          this.diagnostics.inc(`fp_disabled_config_${name}`, 1);
          return undefined;
        }
        if (this.fingerprint.timeout_ms > 0 && perfNow() > overallStart + this.fingerprint.timeout_ms) {
          missing.push({ name, reason: "TIMEOUT" });
          this.diagnostics.inc(`fp_timeout_${name}`, 1);
          warnings.push(`overall_timeout_${name}`);
          return undefined;
        }

        const started = perfNow();
        const res = await withTimeout(Promise.resolve().then(fn), timeoutMs, () => {
          this.recordFailure(name);
        });
        collectorTimings[name] = Math.max(0, Math.floor(perfNow() - started));

        if (!res.ok) {
          missing.push({ name, reason: res.reason });
          this.recordFailure(name);
          this.diagnostics.inc(`fp_failed_${name}`, 1);
          if (res.reason === "TIMEOUT") warnings.push(`${name}_timeout`);
          else errors.push(`${name}_failed`);
          return undefined;
        }
        this.resetFailure(name);
        this.diagnostics.inc(`fp_ok_${name}`, 1);
        return res.value;
      };

      const overallStart = perfNow();
      const tierMinimal = this.tier === "minimal";
      const tierStandard = this.tier === "standard" || this.tier === "extended";
      const tierExtended = this.tier === "extended";

      const canvasTimeout = this.mode === "fast" ? 50 : 120;
      const webglTimeout = this.mode === "fast" ? 80 : 180;
      const audioTimeout = this.mode === "fast" ? 60 : 120;
      const fontsTimeout = this.mode === "fast" ? 120 : 220;

      const screenRes = await collect("screen_hardware", true, 80, async () => {
        const base = collectScreenHardwareSignals();
        base.media_devices = await collectMediaDeviceSignals();
        return base;
      });
      if (screenRes) signals.tier1_hardware = { ...signals.tier1_hardware, ...screenRes };

      if (!tierMinimal) {
        const canvasRes = await collect("canvas", tierStandard, canvasTimeout, async () => {
          if (this.fingerprint.use_workers) {
            try {
              const workerRes = await runWorkerTask({
                type: "canvas",
                payload: { max_pixels: 1000, glyph_pixels: 100, poison_runs: 3, max_data_url_len: 200_000 }
              });
              return workerRes as any;
            } catch {
              // fallback
            }
          }
          return await collectCanvasSignals({ max_pixels: 1000, glyph_pixels: 100, poison_runs: 3, max_data_url_len: 200_000 });
        });
        if (canvasRes) signals.tier1_hardware.canvas = canvasRes;

        const webglRes = await collect("webgl", tierStandard, webglTimeout, async () => {
          return await collectWebglSignals({ max_pixels: 1000, max_data_url_len: 150_000 });
        });
        if (webglRes) signals.tier1_hardware.webgl = webglRes;

        const audioRes = await collect("audio", tierStandard, audioTimeout, async () => {
          return await collectAudioSignals({ max_samples: 1000, max_fft_bins: 128 });
        });
        if (audioRes) signals.tier1_hardware.audio = audioRes;
      }

      const featuresRes = await collect("features", true, 120, () => collectBrowserFeatures());
      if (featuresRes) signals.tier2_software = { ...signals.tier2_software, ...featuresRes };

      if (!tierMinimal) {
        const fontsRes = await collect("fonts", tierStandard, fontsTimeout, async () => {
          if (this.fingerprint.use_workers) {
            try {
              const workerRes = await runWorkerTask({
                type: "fonts",
                payload: {
                  fonts: buildFontList(tierExtended ? 600 : 300),
                  max_detected: tierExtended ? 150 : 80
                }
              });
              return workerRes as any;
            } catch {
              // fallback
            }
          }
          return await collectFontSignals({ max_fonts: tierExtended ? 600 : 300, max_detected: tierExtended ? 150 : 80 });
        });
        if (fontsRes) signals.tier2_software.fonts = fontsRes;
      }

      const monotonicRes = await collect("monotonic", true, 40, () => collectMonotonicSignals());
      if (monotonicRes) signals.tier3_monotonic = { ...signals.tier3_monotonic, ...monotonicRes };

      const stabilityRes = await collect("stability", true, 120, () => collectStabilitySignals());
      if (stabilityRes) {
        signals.tier4_semi_stable = { ...signals.tier4_semi_stable, ...stabilityRes.semi_stable };
        signals.tier5_volatile = { ...signals.tier5_volatile, ...stabilityRes.volatile };
      }

      const envRes = await collect("environmental", !tierMinimal, 350, () => collectEnvironmentalSignals(300));
      if (envRes) signals.environmental = envRes;

      const antiRes = await collect("anti_evasion", tierExtended, 80, () =>
        collectAntiEvasionSignals({
          ua: typeof navigator !== "undefined" ? navigator.userAgent : "",
          features: featuresRes?.features ?? {},
          canvas_poisoned: (signals.tier1_hardware.canvas as any)?.poisoning_detected,
          webgl_poisoned: (signals.tier1_hardware.webgl as any)?.render?.poisoning_detected
        })
      );
      if (antiRes) signals.anti_evasion = antiRes;

      if (this.mode === "continuous") {
        const drift = this.baseline ? detectSignalDrift(this.baseline, signals) : undefined;
        if (drift) signals.drift = drift;
      }

      const durationMs = Math.max(0, Math.floor(perfNow() - overallStart));
      const sizeEstimate = (() => {
        try {
          return JSON.stringify(signals).length;
        } catch {
          return 0;
        }
      })();
      if (sizeEstimate > 500_000) warnings.push("payload_size_exceeds_500kb");
      this.revision += 1;
      signals.collection_meta = {
        mode: this.mode,
        tier: this.tier,
        duration_ms: durationMs,
        collector_timings_ms: collectorTimings,
        errors,
        warnings,
        revision: this.revision,
        updated_at_ms: Date.now(),
        payload_size_bytes: sizeEstimate,
        collected_at_ms: Date.now()
      };

      const snapshot: Snapshot = {
        fingerprint_id,
        signals: safeJson(signals) ?? signals,
        missing_signals: missing
      };

      this.snapshot = snapshot;
      this.lastCollectedAtMs = now;
      if (!this.baseline) this.baseline = snapshot.signals;
      if (this.fingerprint.enable_cache && this.cacheReady) {
        await this.saveCache(snapshot);
      }

      if (this.mode === "deep" && tierExtended) {
        this.startHardwareNoiseCollection(snapshot);
      }
    })().finally(() => {
      this.inflight = undefined;
    });

    return this.inflight;
  }

  flush(): Snapshot | undefined {
    if (!this.enabled) return undefined;
    if (!this.privacy.isCollectionAllowed()) return undefined;
    return this.snapshot;
  }

  private recordFailure(name: string): void {
    const n = (this.failures.get(name) ?? 0) + 1;
    this.failures.set(name, n);
    if (n >= 3) this.disabledCollectors.add(name);
  }

  private resetFailure(name: string): void {
    if (this.failures.has(name)) this.failures.delete(name);
  }

  private async tryInitCache(): Promise<void> {
    if (this.cacheReady) return;
    this.cache = new FingerprintCache();
    try {
      await this.cache.init();
      this.cacheReady = true;
    } catch {
      this.cacheReady = false;
    }
  }

  private cacheKey(): string {
    return `fp_cache_${this.appId}`;
  }

  private async loadCache(): Promise<Snapshot | undefined> {
    if (!this.cache || !this.cacheReady) return undefined;
    try {
      const rec = await this.cache.get(this.cacheKey(), this.fingerprint.cache_ttl_ms);
      if (!rec) return undefined;
      return rec.payload as Snapshot;
    } catch {
      return undefined;
    }
  }

  private async saveCache(snapshot: Snapshot): Promise<void> {
    if (!this.cache || !this.cacheReady) return;
    try {
      await this.cache.put(this.cacheKey(), snapshot);
    } catch {
      // ignore
    }
  }

  private startHardwareNoiseCollection(snapshot: Snapshot): void {
    const signals = snapshot.signals;

    if (!this.hardwareNoiseTasks.clock) {
      this.hardwareNoiseTasks.clock = collectClockDrift({ duration_ms: 10_000, sample_interval_ms: 100 })
        .then((res) => {
          signals.hardware_noise = signals.hardware_noise || {};
          signals.hardware_noise.clock_drift = res;
          this.bumpRevision(signals);
        })
        .catch(() => {
          // ignore
        });
    }

    if (!this.hardwareNoiseTasks.pixel) {
      const width = typeof screen !== "undefined" ? screen.width : 256;
      const height = typeof screen !== "undefined" ? screen.height : 256;
      this.hardwareNoiseTasks.pixel = collectPixelImperfections({ width, height, grid: 32, chunk_ms: 50 })
        .then((res) => {
          signals.hardware_noise = signals.hardware_noise || {};
          signals.hardware_noise.pixel_imperfections = res;
          this.bumpRevision(signals);
        })
        .catch(() => {
          // ignore
        });
    }

    if (!this.hardwareNoiseTasks.audio) {
      this.hardwareNoiseTasks.audio = collectAudioNoiseFloor({ samples: 100, interval_ms: 200, allow_input: this.fingerprint.allow_audio_input })
        .then((res) => {
          signals.hardware_noise = signals.hardware_noise || {};
          signals.hardware_noise.audio_noise = res;
          this.bumpRevision(signals);
        })
        .catch(() => {
          // ignore
        });
    }
  }

  private bumpRevision(signals: any): void {
    this.revision += 1;
    if (!signals.collection_meta) signals.collection_meta = {};
    signals.collection_meta.revision = this.revision;
    signals.collection_meta.updated_at_ms = Date.now();
  }
}
