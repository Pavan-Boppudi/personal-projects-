'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { getKbioConfigStatus, getKbioDiagnosticsSafe, getKbioIdentitySafe, initKbio } from '@/services/kbio';
import type { KbioDiagnostics } from '@kbio/web-sdk';

function toTitle(input: string) {
  return input
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (m) => m.toUpperCase());
}

function formatValue(value: unknown) {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '—';
  if (typeof value === 'string') return value.length ? value : '—';
  return JSON.stringify(value);
}

export default function DeviceFingerprintPage() {
  const [diagnostics, setDiagnostics] = useState<KbioDiagnostics | null>(null);
  const [identity, setIdentity] = useState<ReturnType<typeof getKbioIdentitySafe> | null>(null);
  const [configStatus, setConfigStatus] = useState(getKbioConfigStatus());

  useEffect(() => {
    const status = getKbioConfigStatus();
    setConfigStatus(status);
    if (status.ready) initKbio();

    const timer = setInterval(() => {
      setDiagnostics(getKbioDiagnosticsSafe());
      setIdentity(getKbioIdentitySafe());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const capabilities = diagnostics?.capabilities as any;
  const counters = diagnostics?.counters ?? {};

  const capabilityGroups = useMemo(() => {
    if (!capabilities) return [] as Array<{ title: string; items: Array<{ label: string; value: unknown }> }>;
    const groups: Array<{ title: string; items: Array<{ label: string; value: unknown }> }> = [];
    const pushGroup = (title: string, obj?: Record<string, unknown>) => {
      if (!obj) return;
      groups.push({
        title,
        items: Object.entries(obj).map(([key, value]) => ({ label: toTitle(key), value }))
      });
    };

    pushGroup('Environment', capabilities.env);
    pushGroup('Storage', capabilities.storage);
    pushGroup('Transport', capabilities.transport);
    pushGroup('Input', capabilities.input);
    pushGroup('Fingerprint Signals', capabilities.fingerprint);

    return groups;
  }, [capabilities]);

  const counterEntries = useMemo(
    () => Object.entries(counters).sort((a, b) => b[1] - a[1]),
    [counters]
  );

  return (
    <div className="animate-fade-in-up min-h-screen pb-16">
      {!configStatus.ready && (
        <div className="mb-6 glass-panel rounded-xl p-4 border border-red-500/30 text-red-300">
          Missing environment variables: {configStatus.missing.join(', ')}
        </div>
      )}

      <div className="relative overflow-hidden rounded-3xl glass-panel p-10 mb-10">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute -top-20 -right-10 w-72 h-72 bg-purple-500/20 blur-[120px] rounded-full" />
          <div className="absolute bottom-0 left-10 w-72 h-72 bg-cyan-500/10 blur-[140px] rounded-full" />
        </div>
        <div className="relative z-10">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-500/10 border border-emerald-500/20 rounded-full text-emerald-400 text-xs font-bold uppercase tracking-widest mb-6">
            <span className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse" />
            Live Device Fingerprint
          </div>
          <h1 className="text-4xl md:text-6xl font-black text-white mb-4">Fingerprint + Capability Map</h1>
          <p className="text-slate-400 max-w-3xl">
            Everything shown here is pulled from real SDK diagnostics and capability probes. No fabricated data.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-10">
        <div className="glass-panel p-6 rounded-3xl">
          <div className="text-xs text-slate-500 uppercase font-bold mb-3">Device Identity</div>
          <div className="space-y-2 text-sm text-slate-300">
            <div>
              <span className="text-slate-500">Device ID:</span>
              <div className="text-white font-mono text-xs break-all">{identity?.device_id ?? '—'}</div>
            </div>
            <div>
              <span className="text-slate-500">Session ID:</span>
              <div className="text-white font-mono text-xs break-all">{identity?.session_id ?? '—'}</div>
            </div>
            <div className="flex justify-between text-xs text-slate-400 mt-3">
              <span>Session Pulse</span>
              <span className="text-purple-300 font-semibold">{identity?.session_pulse ?? 0}</span>
            </div>
          </div>
        </div>

        <div className="glass-panel p-6 rounded-3xl">
          <div className="text-xs text-slate-500 uppercase font-bold mb-3">Privacy + Consent</div>
          <div className="space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Consent State</span>
              <span className="text-white font-semibold">{diagnostics?.privacy.consent_state ?? 'unknown'}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Collection Tier</span>
              <span className="text-white font-semibold">{diagnostics?.privacy.collection_tier ?? 'standard'}</span>
            </div>
            <div className="text-[10px] text-slate-500">
              Signals are gated by consent; no keystroke content or DOM text is collected.
            </div>
          </div>
        </div>

        <div className="glass-panel p-6 rounded-3xl">
          <div className="text-xs text-slate-500 uppercase font-bold mb-3">Transport</div>
          <div className="grid grid-cols-3 gap-3 text-center">
            <div>
              <div className="text-2xl font-black text-white">{diagnostics?.transport.queued ?? 0}</div>
              <div className="text-[10px] text-slate-500 uppercase">Queued</div>
            </div>
            <div>
              <div className="text-2xl font-black text-emerald-400">{diagnostics?.transport.sent ?? 0}</div>
              <div className="text-[10px] text-slate-500 uppercase">Sent</div>
            </div>
            <div>
              <div className="text-2xl font-black text-red-400">{diagnostics?.transport.failed ?? 0}</div>
              <div className="text-[10px] text-slate-500 uppercase">Failed</div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8 mb-10">
        <div className="glass-panel p-6 rounded-3xl">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-white">Signal Capture Counters</h2>
            <span className="text-xs text-slate-500">Live totals</span>
          </div>
          <div className="space-y-2 max-h-[420px] overflow-y-auto pr-2 custom-scrollbar">
            {counterEntries.length === 0 && (
              <div className="text-slate-500 text-sm">No counters yet. Generate interaction data.</div>
            )}
            {counterEntries.map(([key, value]) => (
              <div key={key} className="flex items-center justify-between text-xs text-slate-300 border-b border-white/5 py-2">
                <span className="font-mono">{key}</span>
                <span className="text-white font-semibold">{value}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-panel p-6 rounded-3xl">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-white">Recent SDK Errors</h2>
            <span className="text-xs text-slate-500">From diagnostics</span>
          </div>
          <div className="space-y-3 max-h-[420px] overflow-y-auto pr-2 custom-scrollbar">
            {(diagnostics?.recentErrors ?? []).length === 0 && (
              <div className="text-slate-500 text-sm">No errors recorded.</div>
            )}
            {(diagnostics?.recentErrors ?? []).map((err) => (
              <div key={`${err.code}-${err.at}`} className="glass-panel p-3 rounded-xl border border-red-500/20">
                <div className="text-xs text-red-300 font-bold">{err.code}</div>
                <div className="text-xs text-slate-400">{err.message}</div>
                <div className="text-[10px] text-slate-500 mt-1">{new Date(err.at).toLocaleTimeString()}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {capabilityGroups.map((group) => (
          <div key={group.title} className="glass-panel p-6 rounded-3xl">
            <div className="text-xs text-slate-500 uppercase font-bold mb-4">{group.title}</div>
            <div className="space-y-2">
              {group.items.map((item) => (
                <div key={item.label} className="flex items-center justify-between text-xs">
                  <span className="text-slate-300">{item.label}</span>
                  <span className={`font-semibold ${item.value ? 'text-emerald-400' : 'text-slate-500'}`}>
                    {formatValue(item.value)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
