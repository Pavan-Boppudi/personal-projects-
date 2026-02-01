export interface Logger {
  debug(message: string, fields?: Record<string, unknown>): void;
  warn(message: string, fields?: Record<string, unknown>): void;
  error(message: string, fields?: Record<string, unknown>): void;
}

function redact(fields?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!fields) return undefined;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields)) {
    if (k.toLowerCase().includes("api_key")) out[k] = "[REDACTED]";
    else out[k] = v;
  }
  return out;
}

export function createLogger(opts: { debug: boolean }): Logger {
  const enabled = opts.debug && typeof console !== "undefined";
  return {
    debug(message, fields) {
      if (!enabled) return;
      console.log("[kbio]", message, redact(fields));
    },
    warn(message, fields) {
      if (!enabled) return;
      console.warn("[kbio]", message, redact(fields));
    },
    error(message, fields) {
      if (!enabled) return;
      console.error("[kbio]", message, redact(fields));
    }
  };
}

