'use client';

import React, { useEffect, useState } from 'react';
import { getKbioConfigStatus, getKbioDiagnosticsSafe, getKbioHealthSafe, getKbioIdentitySafe, initKbio, kbio } from '@/services/kbio';

export default function SdkStatusWidget() {
    const [stats, setStats] = useState({
        deviceId: 'Initializing...',
        sessionId: 'Initializing...',
        pulse: 0,
        keyboard: 0,
        mouse: 0,
        queued: 0,
        sent: 0,
        failed: 0,
        consent: 'unknown',
        version: '—',
        health: 'pending'
    });

    useEffect(() => {
        const interval = setInterval(() => {
            const configStatus = getKbioConfigStatus();
            if (!configStatus.ready) {
                setStats(prev => ({
                    ...prev,
                    health: 'not_configured',
                    consent: 'unknown',
                    version: '—'
                }));
                return;
            }
            initKbio();
            const identity = getKbioIdentitySafe();
            const diagnostics = getKbioDiagnosticsSafe();
            const health = getKbioHealthSafe();
            if (!identity || !diagnostics) return;
            const counters = diagnostics.counters || {};
            setStats({
                deviceId: identity.device_id || 'Loading...',
                sessionId: identity.session_id || 'Loading...',
                pulse: identity.session_pulse || 0,
                keyboard: counters.keyboard_events_captured ?? 0,
                mouse: counters.mouse_gestures_captured ?? 0,
                queued: diagnostics.transport.queued ?? 0,
                sent: diagnostics.transport.sent ?? 0,
                failed: diagnostics.transport.failed ?? 0,
                consent: diagnostics.privacy.consent_state ?? 'unknown',
                version: diagnostics.sdk?.version ?? '—',
                health: health?.status ?? 'pending'
            });
        }, 1000);

        return () => clearInterval(interval);
    }, []); // Empty dependency array is intentional

    return (
        <div className="fixed bottom-6 right-6 z-50 animate-fade-in-up">
            <div className="glass-panel p-4 rounded-xl shadow-2xl border border-[rgba(255,255,255,0.1)] w-72 backdrop-blur-xl bg-[rgba(15,23,42,0.6)]">

                {/* Header */}
                <div className="flex items-center justify-between mb-3 pb-3 border-b border-[rgba(255,255,255,0.1)]">
                    <div className="flex items-center gap-2">
                        <span className="relative flex h-2.5 w-2.5">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                        </span>
                        <span className="font-bold text-xs text-white uppercase tracking-wider">SDK Status</span>
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono">v{stats.version}</div>
                </div>

                {/* Device Info */}
                <div className="mb-3 space-y-1">
                    <div className="flex flex-col text-xs mb-2">
                        <span className="text-slate-400 mb-0.5">Device ID</span>
                        <span className="text-white font-mono text-[10px] break-all leading-tight">
                            {stats.deviceId}
                        </span>
                    </div>
                    <div className="flex flex-col text-xs mb-2">
                        <span className="text-slate-400 mb-0.5">Session ID</span>
                        <span className="text-white font-mono text-[10px] break-all leading-tight">
                            {stats.sessionId}
                        </span>
                    </div>
                    <div className="flex justify-between text-xs mt-2">
                        <span className="text-slate-400">Session Pulse</span>
                        <span className="text-[hsl(262,83%,58%)] font-bold">{stats.pulse}</span>
                    </div>
                </div>

                {/* Live Buffer Stats */}
                <div className="bg-[rgba(0,0,0,0.2)] rounded-lg p-2 space-y-2">
                    <div className="text-[10px] text-slate-500 uppercase font-bold mb-1">Live Counters</div>

                    <div className="flex justify-between items-center text-xs">
                        <div className="flex items-center gap-1.5 text-slate-300">
                            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
                            Keyboard
                        </div>
                        <span className="font-mono text-white">{stats.keyboard}</span>
                    </div>

                    <div className="flex justify-between items-center text-xs">
                        <div className="flex items-center gap-1.5 text-slate-300">
                            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" /></svg>
                            Mouse Gestures
                        </div>
                        <span className="font-mono text-white">{stats.mouse}</span>
                    </div>

                    <div className="flex justify-between items-center text-xs">
                        <div className="flex items-center gap-1.5 text-slate-300">
                            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7h18M3 12h18M3 17h18" /></svg>
                            Payloads Sent
                        </div>
                        <span className="font-mono text-white">{stats.sent}</span>
                    </div>
                </div>

                <div className="mt-3 pt-2 border-t border-[rgba(255,255,255,0.1)] flex justify-between text-xs">
                    <span className="text-slate-400">Health</span>
                    <span className={`font-black ${stats.health === 'ok' ? 'text-emerald-400' : stats.health === 'degraded' ? 'text-yellow-400' : stats.health === 'blocked' ? 'text-red-400' : 'text-slate-500'}`}>
                        {stats.health.toUpperCase()}
                    </span>
                </div>

                <div className="mt-2 flex justify-between text-xs">
                    <span className="text-slate-400">Consent</span>
                    <span className="text-emerald-400 font-semibold">{stats.consent}</span>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    <button
                        className="px-2 py-1 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                        onClick={() => {
                            try {
                                initKbio();
                                kbio.setConsent({ fraudPrevention: true }, 'user-grant');
                            } catch {
                                // ignore
                            }
                        }}
                    >
                        Grant
                    </button>
                    <button
                        className="px-2 py-1 rounded bg-red-500/20 text-red-300 border border-red-500/30"
                        onClick={() => {
                            try {
                                initKbio();
                                kbio.setConsent({ fraudPrevention: false }, 'user-deny');
                            } catch {
                                // ignore
                            }
                        }}
                    >
                        Deny
                    </button>
                    <button
                        className="col-span-2 px-2 py-1 rounded bg-slate-700/40 text-slate-200 border border-white/10"
                        onClick={async () => {
                            try {
                                initKbio();
                                await kbio.optOut('user-optout');
                            } catch {
                                // ignore
                            }
                        }}
                    >
                        Opt Out
                    </button>
                </div>

            </div>
        </div>
    );
}
