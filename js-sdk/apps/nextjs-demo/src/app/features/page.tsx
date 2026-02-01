'use client';

import React, { useEffect, useState } from 'react';
import BestPracticesPanel from '@/components/BestPracticesPanel';
import { getKbioDiagnosticsSafe, initKbio } from '@/services/kbio';

export default function Features() {
    const [stats, setStats] = useState({
        keyboardCaptured: 0,
        keyboardDropped: 0,
        mouseCaptured: 0,
        mouseDropped: 0,
        payloadsQueued: 0,
        payloadsSent: 0,
        payloadsFailed: 0,
        consent: 'unknown'
    });

    useEffect(() => {
        const interval = setInterval(() => {
            initKbio();
            const diagnostics = getKbioDiagnosticsSafe();
            if (!diagnostics) return;
            const counters = diagnostics.counters || {};
            setStats({
                keyboardCaptured: counters.keyboard_events_captured ?? 0,
                keyboardDropped: counters.keyboard_events_dropped ?? 0,
                mouseCaptured: counters.mouse_gestures_captured ?? 0,
                mouseDropped: counters.mouse_gestures_dropped ?? 0,
                payloadsQueued: counters.payloads_queued ?? 0,
                payloadsSent: counters.payloads_sent ?? 0,
                payloadsFailed: counters.payloads_failed ?? 0,
                consent: diagnostics.privacy.consent_state ?? 'unknown'
            });
        }, 500);

        return () => clearInterval(interval);
    }, []);

    const captureHealth = stats.payloadsFailed > 0 ? 'degraded' : 'ok';

    return (
        <div className="animate-fade-in-up space-y-12">
            <div className="text-center max-w-3xl mx-auto">
                <div className="inline-flex items-center gap-2 px-4 py-2 bg-purple-500/10 border border-purple-500/20 rounded-full text-purple-400 text-xs font-bold uppercase tracking-widest mb-6">
                    <span className="w-2 h-2 bg-purple-500 rounded-full animate-pulse" />
                    Behavioral Signal Lab
                </div>
                <h1 className="text-5xl md:text-6xl font-black text-white tracking-tight mb-4">
                    Signals, Not Content
                </h1>
                <p className="text-slate-400 text-lg leading-relaxed">
                    The new KBio Web SDK only counts behavioral events. No keystroke content, no DOM text, no raw coordinates.
                </p>
            </div>

            <div className="glass-panel rounded-3xl overflow-hidden">
                <div className="p-6 border-b border-white/5 flex justify-between items-center bg-gradient-to-r from-blue-500/10 to-purple-500/10">
                    <div>
                        <h2 className="text-xl font-bold text-white mb-1">⌨️ Signal Capture</h2>
                        <p className="text-xs text-slate-400">Live counters from the SDK diagnostics stream</p>
                    </div>
                    <div className="flex items-center gap-4">
                        <div className="text-right">
                            <div className="text-2xl font-black text-blue-400">{stats.keyboardCaptured}</div>
                            <div className="text-[10px] text-slate-500 uppercase">Keyboard events</div>
                        </div>
                        <div className="text-right">
                            <div className="text-2xl font-black text-purple-400">{stats.mouseCaptured}</div>
                            <div className="text-[10px] text-slate-500 uppercase">Mouse gestures</div>
                        </div>
                    </div>
                </div>

                <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="glass-panel p-6 rounded-2xl text-center">
                        <div className="text-4xl font-black text-blue-400 mb-2">{stats.keyboardCaptured}</div>
                        <div className="text-xs text-slate-500 uppercase font-bold">Keyboard Captured</div>
                        <div className="text-[10px] text-slate-600 mt-1">Dropped: {stats.keyboardDropped}</div>
                    </div>
                    <div className="glass-panel p-6 rounded-2xl text-center">
                        <div className="text-4xl font-black text-purple-400 mb-2">{stats.mouseCaptured}</div>
                        <div className="text-xs text-slate-500 uppercase font-bold">Mouse Gestures</div>
                        <div className="text-[10px] text-slate-600 mt-1">Dropped: {stats.mouseDropped}</div>
                    </div>
                </div>
            </div>

            <div className="glass-panel rounded-3xl overflow-hidden">
                <div className="p-6 border-b border-white/5 flex justify-between items-center bg-gradient-to-r from-emerald-500/10 to-teal-500/10">
                    <div>
                        <h2 className="text-xl font-bold text-white mb-1">🚚 Transport Pipeline</h2>
                        <p className="text-xs text-slate-400">Queued and delivered payloads</p>
                    </div>
                    <div className={`text-xs font-bold px-3 py-1 rounded-full border ${captureHealth === 'ok' ? 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10' : 'text-yellow-400 border-yellow-500/30 bg-yellow-500/10'}`}>
                        {captureHealth.toUpperCase()}
                    </div>
                </div>

                <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="glass-panel p-6 rounded-2xl text-center">
                        <div className="text-3xl font-black text-slate-200 mb-2">{stats.payloadsQueued}</div>
                        <div className="text-xs text-slate-500 uppercase font-bold">Queued</div>
                    </div>
                    <div className="glass-panel p-6 rounded-2xl text-center">
                        <div className="text-3xl font-black text-emerald-400 mb-2">{stats.payloadsSent}</div>
                        <div className="text-xs text-slate-500 uppercase font-bold">Sent</div>
                    </div>
                    <div className="glass-panel p-6 rounded-2xl text-center">
                        <div className="text-3xl font-black text-red-400 mb-2">{stats.payloadsFailed}</div>
                        <div className="text-xs text-slate-500 uppercase font-bold">Failed</div>
                    </div>
                </div>
            </div>

            <div className="glass-panel rounded-3xl overflow-hidden">
                <div className="p-6 border-b border-white/5 flex justify-between items-center bg-gradient-to-r from-pink-500/10 to-orange-500/10">
                    <div>
                        <h2 className="text-xl font-bold text-white mb-1">🔐 Privacy Controls</h2>
                        <p className="text-xs text-slate-400">Consent state and redaction rules</p>
                    </div>
                </div>

                <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="glass-panel p-6 rounded-2xl">
                        <div className="text-xs text-slate-500 uppercase font-bold mb-2">Consent State</div>
                        <div className="text-3xl font-black text-white">{stats.consent}</div>
                        <div className="text-[10px] text-slate-500 mt-2">
                            Use the consent controls in the SDK widget to grant or deny collection.
                        </div>
                    </div>
                    <div className="glass-panel p-6 rounded-2xl">
                        <div className="text-xs text-slate-500 uppercase font-bold mb-2">Redaction Rules</div>
                        <ul className="text-xs text-slate-400 space-y-1">
                            <li>• `.kbio-redact` elements are suppressed</li>
                            <li>• Password inputs are always redacted</li>
                            <li>• Only behavioral timing + motion signals are collected</li>
                        </ul>
                    </div>
                </div>
            </div>

            <div className="space-y-4">
                <div className="text-center">
                    <h2 className="text-3xl md:text-4xl font-black text-white mb-2">Best Practices</h2>
                    <p className="text-slate-400 text-sm max-w-2xl mx-auto">
                        A live checklist that validates configuration, privacy posture, diagnostics, and reliability guidance.
                    </p>
                </div>
                <BestPracticesPanel />
            </div>
        </div>
    );
}
