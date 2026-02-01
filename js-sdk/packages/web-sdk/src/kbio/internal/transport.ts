import type { Logger } from "./logger";
import type { ResolvedConfig } from "./config";
import type { QueueEntry, QueueStore } from "./queueStore";
import { utf8ByteLength } from "./bytes";
import { sleepMs } from "./sleep";
import { nowIso } from "./time";

export interface TransportStats {
  queued: number;
  sent: number;
  failed: number;
  queue_bytes: number;
  oldest_age_ms: number;
  circuit_open: boolean;
}

export class Transport {
  private stats = { queued: 0, sent: 0, failed: 0 };
  private queueBytes = 0;
  private entries: QueueEntry[] = [];
  private sendTimer: ReturnType<typeof setInterval> | undefined;
  private leader = true;
  private leaderFlushIntervalMs: number | undefined;

  private consecutiveFailures = 0;
  private circuitOpenUntilMs = 0;

  constructor(
    private config: ResolvedConfig,
    private logger: Logger,
    private store: QueueStore,
    private hooks?: {
      onQueued?: (payloadId: string) => void;
      onSent?: (payloadId: string, status: number, latencyMs: number, responseText?: string) => void;
      onFailed?: (payloadId: string, error: string, status?: number) => void;
    }
  ) {}

  async init(): Promise<void> {
    await this.store.init();
    this.entries = await this.store.list();
    this.queueBytes = this.entries.reduce((sum, e) => sum + e.byteSize, 0);
    this.gcByAge();
  }

  setLeader(isLeader: boolean, opts?: { flushIntervalMs?: number }): void {
    this.leader = isLeader;
    this.leaderFlushIntervalMs = isLeader ? opts?.flushIntervalMs : undefined;
    this.restartTimerIfNeeded();
  }

  applyConfig(config: ResolvedConfig): void {
    this.config = config;
    this.restartTimerIfNeeded();
  }

  getStats(): TransportStats {
    return {
      queued: this.entries.length,
      sent: this.stats.sent,
      failed: this.stats.failed,
      queue_bytes: this.queueBytes,
      oldest_age_ms: this.oldestAgeMs(),
      circuit_open: Date.now() < this.circuitOpenUntilMs
    };
  }

  start(): void {
    this.restartTimerIfNeeded();
  }

  stop(): void {
    if (this.sendTimer) clearInterval(this.sendTimer);
    this.sendTimer = undefined;
  }

  async clearQueue(): Promise<void> {
    this.entries = [];
    this.queueBytes = 0;
    await this.store.clear();
  }

  async enqueue(entry: Omit<QueueEntry, "queuedAt">): Promise<{ ok: true } | { ok: false; reason: string }> {
    this.gcByAge();

    if (entry.byteSize > this.config.transport.max_batch_bytes) {
      return { ok: false, reason: "payload_exceeds_max_batch_bytes" };
    }

    // Backpressure before adding
    const maxBytes = this.config.transport.max_queue_bytes;
    if (maxBytes > 0 && this.queueBytes + entry.byteSize > maxBytes) {
      const policy = this.config.transport.backpressure_policy;
      if (policy === "drop_newest") return { ok: false, reason: "queue_full_drop_newest" };
      if (policy === "halt_collection") return { ok: false, reason: "queue_full_halt_collection" };
      // drop_oldest
      while (this.entries.length && this.queueBytes + entry.byteSize > maxBytes) {
        const oldest = this.entries.shift();
        if (!oldest) break;
        this.queueBytes -= oldest.byteSize;
        await this.store.delete(oldest.payloadId);
      }
    }

    const queuedAt = nowIso();
    const full: QueueEntry = { ...entry, queuedAt };
    await this.store.put(full);
    this.entries.push(full);
    this.entries.sort((a, b) => a.createdAtMs - b.createdAtMs);
    this.queueBytes += full.byteSize;
    this.stats.queued += 1;
    this.hooks?.onQueued?.(full.payloadId);
    return { ok: true };
  }

  async flush(opts?: { timeoutMs?: number; keepalive?: boolean }): Promise<{ sent: number; failed: number }> {
    const deadlineAt = typeof opts?.timeoutMs === "number" ? Date.now() + Math.max(0, opts.timeoutMs) : undefined;
    let sent = 0;
    let failed = 0;

    this.gcByAge();

    if (this.isOffline()) return { sent: 0, failed: 0 };
    if (Date.now() < this.circuitOpenUntilMs) return { sent: 0, failed: 0 };

    while (this.entries.length) {
      if (deadlineAt !== undefined && Date.now() > deadlineAt) break;
      const entry = this.entries[0];
      const res = await this.sendWithRetry(entry, { keepalive: opts?.keepalive, deadlineAt });
      if (res.ok) {
        await this.store.delete(entry.payloadId);
        this.entries.shift();
        this.queueBytes -= entry.byteSize;
        sent += 1;
      } else {
        failed += 1;
        if (!res.retryable) {
          await this.store.delete(entry.payloadId);
          this.entries.shift();
          this.queueBytes -= entry.byteSize;
        }
        break;
      }
    }

    return { sent, failed };
  }

  private restartTimerIfNeeded(): void {
    this.stop();
    if (!this.leader) return;
    if (this.config.transport.mode === "manual") return;
    if (typeof window === "undefined") return;
    const interval = this.leaderFlushIntervalMs ?? this.config.transport.send_interval_ms;
    this.sendTimer = setInterval(() => {
      void this.flush({ timeoutMs: 2000, keepalive: false });
    }, interval);
  }

  private gcByAge(): void {
    const maxAge = this.config.transport.max_queue_age_ms;
    if (maxAge <= 0) return;
    const cutoff = Date.now() - maxAge;
    const keep: QueueEntry[] = [];
    let removedBytes = 0;
    for (const e of this.entries) {
      if (e.createdAtMs < cutoff) {
        removedBytes += e.byteSize;
        void this.store.delete(e.payloadId);
      } else {
        keep.push(e);
      }
    }
    this.entries = keep;
    this.queueBytes = Math.max(0, this.queueBytes - removedBytes);
  }

  private oldestAgeMs(): number {
    if (!this.entries.length) return 0;
    const oldest = this.entries[0];
    return Math.max(0, Date.now() - oldest.createdAtMs);
  }

  private isOffline(): boolean {
    try {
      if (typeof navigator === "undefined") return false;
      return navigator.onLine === false;
    } catch {
      return false;
    }
  }

  private openCircuit(): void {
    // simple circuit breaker: 30s open after 5 consecutive failures
    this.circuitOpenUntilMs = Date.now() + 30_000;
    this.consecutiveFailures = 0;
  }

  private async sendWithRetry(
    entry: QueueEntry,
    opts: { keepalive?: boolean; deadlineAt?: number }
  ): Promise<{ ok: true; status: number; latencyMs: number; responseText?: string } | { ok: false; retryable: boolean; status?: number; error: string }> {
    const retry = this.config.transport.retry;
    const maxAttempts = Math.max(0, retry.max_attempts);
    let attempt = 0;

    for (;;) {
      if (opts.deadlineAt !== undefined && Date.now() > opts.deadlineAt) {
        return { ok: false, retryable: true, error: "timeout" };
      }

      const startedAt = Date.now();
      const res = await this.sendOnce(entry, { keepalive: opts.keepalive, deadlineAt: opts.deadlineAt, attempt });
      const latencyMs = Math.max(0, Date.now() - startedAt);

      if (res.ok) {
        this.stats.sent += 1;
        this.consecutiveFailures = 0;
        this.hooks?.onSent?.(entry.payloadId, res.status, latencyMs, res.responseText);
        return { ...res, latencyMs };
      }

      this.stats.failed += 1;
      this.consecutiveFailures += 1;
      this.hooks?.onFailed?.(entry.payloadId, res.error, res.status);

      if (this.consecutiveFailures >= 5) this.openCircuit();

      if (!res.retryable) return res;
      attempt += 1;
      if (attempt > maxAttempts) return { ok: false, retryable: true, status: res.status, error: "max_attempts_exceeded" };

      const base = retry.base_delay_ms;
      const exp = Math.min(retry.max_delay_ms, base * Math.pow(2, attempt - 1));
      const jitter = retry.jitter ? exp * (0.5 + Math.random()) : exp;
      await sleepMs(Math.floor(jitter));
    }
  }

  private async sendOnce(
    entry: QueueEntry,
    opts: { keepalive?: boolean; deadlineAt?: number; attempt: number }
  ): Promise<{ ok: true; status: number; responseText?: string } | { ok: false; retryable: boolean; status?: number; error: string }> {
    try {
      if (typeof fetch === "undefined") return { ok: false, retryable: true, error: "fetch_unavailable" };

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "X-Idempotency-Key": entry.payloadId,
        "X-Kbio-Attempt": String(opts.attempt),
        "X-Kbio-Body-Sha256": entry.sha256,
        Authorization: `Bearer ${this.config.api_key}`
      };

      const keepalive = opts.keepalive === true;
      const { signal, cleanup } = abortSignalForDeadline(opts.deadlineAt);
      const response = await fetch(
        this.config.endpoint,
        {
          method: "POST",
          headers,
          body: entry.body,
          keepalive,
          signal
        } as any
      ).finally(cleanup);

      const status = response.status;
      const responseText = await safeReadText(response);

      if (status >= 200 && status < 300) return { ok: true, status, responseText };

      const retryable = status === 429 || status >= 500;
      this.logger.warn("transport send failed", { status });
      return { ok: false, retryable, status, error: `http_${status}` };
    } catch (e) {
      const msg = e instanceof Error ? e.message : "send_failed";
      return { ok: false, retryable: true, error: msg };
    }
  }
}

export function makeQueueEntry(input: {
  payloadId: string;
  body: string;
  createdAtMs: number;
  sha256: string;
}): Omit<QueueEntry, "queuedAt"> {
  return {
    payloadId: input.payloadId,
    body: input.body,
    createdAtMs: input.createdAtMs,
    sha256: input.sha256,
    byteSize: utf8ByteLength(input.body)
  };
}

async function safeReadText(response: Response): Promise<string | undefined> {
  try {
    return await response.text();
  } catch {
    return undefined;
  }
}

function abortSignalForDeadline(
  deadlineAt?: number
): { signal: AbortSignal | undefined; cleanup: () => void } {
  if (typeof AbortController === "undefined") return { signal: undefined, cleanup: () => {} };
  if (deadlineAt === undefined) return { signal: undefined, cleanup: () => {} };

  const remaining = deadlineAt - Date.now();
  if (remaining <= 0) {
    const c = new AbortController();
    c.abort();
    return { signal: c.signal, cleanup: () => {} };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), remaining);
  return { signal: controller.signal, cleanup: () => clearTimeout(timer) };
}
