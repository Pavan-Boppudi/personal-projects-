"use client";

import React, { useEffect, useMemo, useState } from "react";
import type { KbioDiagnostics, PersistedDiagnostics, SelfTestResult } from "@kbio/web-sdk";
import { getKbioConfigStatus, getKbioDiagnosticsSafe, getKbioHealthSafe, initKbio, kbio, kbioConfig } from "@/services/kbio";

type Practice = { label: string; ok: boolean; detail: string };

function maskKey(value: string | undefined): string {
  if (!value) return "—";
  if (value.length <= 8) return `${value[0]}••••`;
  return `${value.slice(0, 3)}••••${value.slice(-4)}`;
}

function formatTime(value?: string | null): string {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleTimeString();
  } catch {
    return "—";
  }
}

export default function BestPracticesPanel() {
  const [diagnostics, setDiagnostics] = useState<KbioDiagnostics | null>(null);
  const [health, setHealth] = useState(getKbioHealthSafe());
  const [persisted, setPersisted] = useState<PersistedDiagnostics | null>(null);
  const [selfTest, setSelfTest] = useState<SelfTestResult | null>(null);
  const [selfTestRunning, setSelfTestRunning] = useState(false);
  const [exportSnapshot, setExportSnapshot] = useState<KbioDiagnostics | null>(null);
  const [lastExportAt, setLastExportAt] = useState<string | null>(null);

  useEffect(() => {
    const status = getKbioConfigStatus();
    if (!status.ready) return;
    initKbio();
    let unsub = () => {};
    try {
      unsub = kbio.setDiagnosticsExporter(
        (snapshot) => {
          setExportSnapshot(snapshot);
          setLastExportAt(new Date().toISOString());
        },
        { interval_ms: 15_000, max_calls_per_minute: 6, include_recent_errors: false }
      );
    } catch {
      // ignore
    }
    return () => {
      try {
        unsub();
      } catch {
        // ignore
      }
    };
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      const status = getKbioConfigStatus();
      if (!status.ready) return;
      initKbio();
      setDiagnostics(getKbioDiagnosticsSafe());
      setHealth(getKbioHealthSafe());
      try {
        setPersisted(kbio.getPersistedDiagnostics());
      } catch {
        setPersisted(null);
      }
    }, 1500);
    return () => clearInterval(interval);
  }, []);

  const practices = useMemo<Practice[]>(() => {
    const configStatus = getKbioConfigStatus();
    const privacy = kbioConfig.privacy ?? {};
    const appEvents = kbioConfig.app_events ?? {};
    const diagnosticsCfg = kbioConfig.diagnostics ?? {};
    const transport = kbioConfig.transport ?? {};
    const multitab = kbioConfig.multitab ?? {};

    const debugExpected = process.env.NODE_ENV !== "production";
    const debugOk = diagnosticsCfg.debug === debugExpected;

    return [
      {
        label: "Config from environment variables",
        ok: configStatus.ready,
        detail: configStatus.ready ? "All required env vars set" : `Missing: ${configStatus.missing.join(", ")}`
      },
      {
        label: "Consent required + privacy signals respected",
        ok: privacy.consent_mode === "required" && privacy.respect_privacy_signals === true,
        detail: `consent_mode=${privacy.consent_mode ?? "unset"}, respect_privacy_signals=${privacy.respect_privacy_signals ?? false}`
      },
      {
        label: "Redaction selectors configured",
        ok: (privacy.redaction_selectors?.length ?? 0) > 0,
        detail: `${privacy.redaction_selectors?.length ?? 0} selector(s)`
      },
      {
        label: "App event allowlist + prefixes",
        ok: (appEvents.allowed_event_names?.length ?? 0) > 0 && ((appEvents.event_name_prefixes?.length ?? 0) > 0 || !!appEvents.event_name_required_prefix),
        detail: `allowlist=${appEvents.allowed_event_names?.length ?? 0}, prefixes=${appEvents.event_name_prefixes?.length ?? 0}`
      },
      {
        label: "Critical actions instrumented",
        ok: (kbioConfig.critical_actions?.length ?? 0) > 0,
        detail: `${kbioConfig.critical_actions?.length ?? 0} action(s)`
      },
      {
        label: "Diagnostics enabled",
        ok: diagnosticsCfg.enabled !== false,
        detail: `debug=${diagnosticsCfg.debug ?? false}`
      },
      {
        label: "Debug gated to non-production",
        ok: debugOk,
        detail: `expected=${debugExpected}, actual=${diagnosticsCfg.debug ?? false}`
      },
      {
        label: "Long task monitoring configured",
        ok: diagnosticsCfg.long_task_monitoring === true,
        detail: `warn_ms=${diagnosticsCfg.long_task_warn_ms ?? 0}`
      },
      {
        label: "Diagnostics export hook active",
        ok: !!lastExportAt,
        detail: lastExportAt ? `last_export=${formatTime(lastExportAt)}` : "not started"
      },
      {
        label: "Diagnostics persistence enabled",
        ok: diagnosticsCfg.persistence?.enabled === true,
        detail: `storage=${diagnosticsCfg.persistence?.storage ?? "session"}`
      },
      {
        label: "Multitab leader coordination enabled",
        ok: multitab.enabled === true || transport.enable_multitab_leader === true,
        detail: `enabled=${multitab.enabled ?? transport.enable_multitab_leader ?? false}`
      },
      {
        label: "Transport retries + backpressure",
        ok: (transport.retry?.max_attempts ?? 0) > 0 && !!transport.backpressure_policy,
        detail: `retries=${transport.retry?.max_attempts ?? 0}, backpressure=${transport.backpressure_policy ?? "default"}`
      }
    ];
  }, [lastExportAt]);

  const consentState = diagnostics?.privacy?.consent_state ?? "unknown";
  const perf = diagnostics?.performance;
  const multitab = diagnostics?.multitab;
  const exportCounters = exportSnapshot?.counters ?? {};

  const exportErrors = diagnostics?.counters?.diagnostics_exporter_errors ?? 0;
  const exportDrops = diagnostics?.counters?.diagnostics_export_dropped_rate_limit ?? 0;

  const runSelfTest = async () => {
    setSelfTestRunning(true);
    try {
      const status = getKbioConfigStatus();
      if (!status.ready) {
        setSelfTest({
          status: "blocked",
          checks: [{ name: "config", ok: false, details: `missing: ${status.missing.join(", ")}` }]
        });
      } else {
        initKbio();
        const result = await kbio.selfTest({ ping: true, timeoutMs: 2000 });
        setSelfTest(result);
      }
    } catch (e) {
      setSelfTest({
        status: "degraded",
        checks: [{ name: "self_test", ok: false, details: e instanceof Error ? e.message : "self_test_failed" }]
      });
    } finally {
      setSelfTestRunning(false);
    }
  };

  return (
    <div className="glass-panel rounded-3xl p-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-white mb-1">Best Practices Control Room</h2>
          <p className="text-sm text-slate-400">
            Live alignment with privacy, reliability, and observability guidance.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <div className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-xs text-slate-300">
            App ID: <span className="font-mono text-white">{kbioConfig.app_id || "—"}</span>
          </div>
          <div className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-xs text-slate-300">
            API Key: <span className="font-mono text-white">{maskKey(kbioConfig.api_key)}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="glass-panel p-4 rounded-2xl">
          <div className="text-xs text-slate-500 uppercase font-bold mb-2">Health</div>
          <div className={`text-2xl font-black ${health?.status === "ok" ? "text-emerald-400" : health?.status === "degraded" ? "text-yellow-400" : "text-red-400"}`}>
            {(health?.status ?? "unknown").toUpperCase()}
          </div>
          <div className="text-[10px] text-slate-500 mt-2">Consent: {consentState}</div>
        </div>
        <div className="glass-panel p-4 rounded-2xl">
          <div className="text-xs text-slate-500 uppercase font-bold mb-2">Long Tasks</div>
          <div className="text-2xl font-black text-blue-400">{perf?.long_task_count ?? 0}</div>
          <div className="text-[10px] text-slate-500 mt-2">Max: {perf?.long_task_max_ms ?? 0}ms</div>
        </div>
        <div className="glass-panel p-4 rounded-2xl">
          <div className="text-xs text-slate-500 uppercase font-bold mb-2">Multitab</div>
          <div className="text-2xl font-black text-purple-400">{multitab?.role ?? "none"}</div>
          <div className="text-[10px] text-slate-500 mt-2">Channel: {multitab?.channel ?? "none"}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {practices.map((practice) => (
          <div key={practice.label} className="flex items-center justify-between bg-white/5 border border-white/10 rounded-2xl px-4 py-3">
            <div>
              <div className="text-sm font-semibold text-white">{practice.label}</div>
              <div className="text-[11px] text-slate-500">{practice.detail}</div>
            </div>
            <div className={`text-xs font-bold px-2 py-1 rounded-full border ${practice.ok ? "text-emerald-300 border-emerald-500/30 bg-emerald-500/10" : "text-yellow-300 border-yellow-500/30 bg-yellow-500/10"}`}>
              {practice.ok ? "OK" : "CHECK"}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="glass-panel p-6 rounded-2xl">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="text-xs text-slate-500 uppercase font-bold">Self-test</div>
              <div className="text-sm text-slate-400">Runs config + capability checks (optional ping)</div>
            </div>
            <button
              onClick={runSelfTest}
              disabled={selfTestRunning}
              className="px-3 py-2 rounded-lg bg-purple-500/20 text-purple-300 border border-purple-500/30 text-xs font-bold disabled:opacity-60"
            >
              {selfTestRunning ? "Running..." : "Run Self-test"}
            </button>
          </div>
          {selfTest ? (
            <div className="space-y-2">
              <div className={`text-xs font-bold ${selfTest.status === "ok" ? "text-emerald-400" : selfTest.status === "degraded" ? "text-yellow-400" : "text-red-400"}`}>
                Status: {selfTest.status.toUpperCase()}
              </div>
              <div className="space-y-1">
                {selfTest.checks.map((check) => (
                  <div key={check.name} className="text-[11px] text-slate-400 flex items-center justify-between gap-2">
                    <span>{check.name}</span>
                    <span className={check.ok ? "text-emerald-400" : "text-yellow-400"}>{check.ok ? "ok" : check.details ?? "fail"}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-500">No self-test run yet.</div>
          )}
        </div>

        <div className="glass-panel p-6 rounded-2xl space-y-3">
          <div>
            <div className="text-xs text-slate-500 uppercase font-bold">Export + Persistence</div>
            <div className="text-sm text-slate-400">Rate-limited diagnostics export with optional persistence.</div>
          </div>
          <div className="text-xs text-slate-300">
            Last export: <span className="text-white">{formatTime(lastExportAt)}</span>
          </div>
          <div className="text-xs text-slate-300">
            Export drops: <span className="text-white">{exportDrops}</span> • Export errors: <span className="text-white">{exportErrors}</span>
          </div>
          <div className="text-[11px] text-slate-500">Counters: {Object.keys(exportCounters).length} keys</div>
          <div className="border-t border-white/10 pt-3">
            <div className="text-xs text-slate-300 mb-2">Persisted snapshot:</div>
            {persisted ? (
              <div className="space-y-1 text-[11px] text-slate-400">
                <div>Saved: {formatTime(persisted.saved_at)}</div>
                <div>Expires: {formatTime(persisted.expires_at)}</div>
                <div>Last error: {persisted.last_error?.code ?? "—"}</div>
              </div>
            ) : (
              <div className="text-[11px] text-slate-500">No persisted snapshot available.</div>
            )}
            <button
              className="mt-3 px-3 py-2 rounded-lg bg-slate-700/50 text-slate-200 border border-white/10 text-xs font-bold"
              onClick={() => {
                try {
                  kbio.clearPersistedDiagnostics();
                  setPersisted(null);
                } catch {
                  // ignore
                }
              }}
            >
              Clear Persisted Snapshot
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
