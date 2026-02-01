'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import SecurityBreakdown from '@/components/SecurityBreakdown';
import { getKbioConfigStatus, getKbioDiagnosticsSafe, getKbioIdentitySafe, initKbio, kbio } from '@/services/kbio';
import type { KbioAssessment, KbioDiagnostics } from '@kbio/web-sdk';

export default function Dashboard() {
    const { user } = useAuth();
    const configStatus = getKbioConfigStatus();
    const [history, setHistory] = useState<KbioAssessment[]>([]);
    const [selectedResult, setSelectedResult] = useState<KbioAssessment | null>(null);
    const [diagnostics, setDiagnostics] = useState<KbioDiagnostics | null>(null);
    const [identity, setIdentity] = useState<ReturnType<typeof getKbioIdentitySafe> | null>(null);
    const [loading, setLoading] = useState(true);
    const [assessmentError, setAssessmentError] = useState<string | null>(null);

    const displayResult = selectedResult || history[0] || null;

    useEffect(() => {
        const configStatus = getKbioConfigStatus();
        if (!configStatus.ready) return;
        initKbio();
        const unsub = kbio.on('assessment_received', (payload) => {
            const assessment = payload as KbioAssessment;
            if (!assessment) return;
            setHistory(prev => {
                if (prev.length > 0 && prev[0].assessment_id === assessment.assessment_id) return prev;
                return [assessment, ...prev].slice(0, 50);
            });
            setLoading(false);
            setAssessmentError(null);
        });

        const timer = setInterval(() => {
            setDiagnostics(getKbioDiagnosticsSafe());
            setIdentity(getKbioIdentitySafe());
        }, 1000);

        return () => {
            clearInterval(timer);
            unsub();
        };
    }, [user]);

    const counters = diagnostics?.counters ?? {};

    const getScoreColor = (score: number | null | undefined) => {
        if (score === null || score === undefined) return 'text-slate-500';
        if (score >= 80) return 'text-emerald-400';
        if (score >= 60) return 'text-yellow-400';
        if (score >= 40) return 'text-orange-400';
        return 'text-red-400';
    };

    const getRiskBadge = (risk?: string) => {
        const level = (risk ?? '').toLowerCase();
        if (level === 'low') return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
        if (level === 'medium') return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30';
        if (level === 'high') return 'bg-red-500/20 text-red-400 border-red-500/30';
        return 'bg-slate-500/20 text-slate-300 border-slate-500/30';
    };

    async function requestAssessment() {
        setAssessmentError(null);
        try {
            await kbio.getAssessment({ forceFlush: true, action: { name: 'manual_check' }, timeoutMs: 4000, cacheTtlMs: 0 });
        } catch (e) {
            setAssessmentError(e instanceof Error ? e.message : 'Assessment failed');
        }
    }

    return (
        <div className="animate-fade-in-up min-h-screen">
            {!configStatus.ready && (
                <div className="mb-6 glass-panel rounded-xl p-4 border border-red-500/30 text-red-300">
                    Missing environment variables: {configStatus.missing.join(', ')}
                </div>
            )}
            <header className="mb-8 flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
                <div>
                    <div className="flex items-center gap-3 mb-2">
                        <div className="w-3 h-3 bg-emerald-500 rounded-full animate-pulse" />
                        <span className="text-xs font-mono text-emerald-400 uppercase tracking-widest">Live KBio Assessments</span>
                    </div>
                    <h1 className="text-4xl md:text-5xl font-black text-white tracking-tight mb-2">KBio Intelligence Console</h1>
                    <p className="text-slate-400 max-w-xl">
                        Real-time assessments from the active SDK session. No mock data.
                    </p>
                </div>
                <div className="flex gap-3 flex-wrap items-center">
                    {identity?.session_id && (
                        <div className="glass-panel px-4 py-2 rounded-xl flex items-center gap-2 text-xs">
                            <span className="text-slate-500">Session</span>
                            <span className="text-white font-mono truncate max-w-[180px]">{identity.session_id}</span>
                        </div>
                    )}
                    {identity?.device_id && (
                        <div className="glass-panel px-4 py-2 rounded-xl flex items-center gap-2 text-xs">
                            <span className="text-slate-500">Device</span>
                            <span className="text-white font-mono truncate max-w-[180px]">{identity.device_id}</span>
                        </div>
                    )}
                    <div className="glass-panel px-4 py-2 rounded-xl flex items-center gap-2 text-xs">
                        <span className="text-slate-500">Pulse</span>
                        <span className="text-[hsl(262,83%,58%)] font-bold">{identity?.session_pulse ?? 0}</span>
                    </div>
                </div>
            </header>

            {loading && history.length === 0 ? (
                <div className="flex items-center justify-center p-20">
                    <div className="w-12 h-12 border-4 border-purple-500 border-t-transparent rounded-full animate-spin" />
                </div>
            ) : (
                <>
                    {history.length > 0 && (
                        <div className="glass-panel p-6 rounded-3xl mb-8 overflow-hidden">
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="font-bold text-white flex items-center gap-2">
                                    <span>📊</span> Assessment History
                                </h3>
                                {selectedResult && (
                                    <button
                                        onClick={() => setSelectedResult(null)}
                                        className="text-xs text-purple-400 hover:text-purple-300 transition-colors"
                                    >
                                        View Latest Live Data
                                    </button>
                                )}
                            </div>
                            <div className="flex gap-2 items-end h-32 pl-1 pb-2 overflow-x-auto no-scrollbar">
                                {history.slice(0, 20).map((h, i) => {
                                    const isSelected = selectedResult === h || (!selectedResult && i === 0);
                                    const height = Math.max(10, (h.score || 0));
                                    let colorClass = 'bg-slate-600';
                                    if ((h.score || 0) >= 80) colorClass = 'bg-emerald-500';
                                    else if ((h.score || 0) >= 60) colorClass = 'bg-yellow-500';
                                    else if ((h.score || 0) >= 40) colorClass = 'bg-orange-500';
                                    else colorClass = 'bg-red-500';

                                    return (
                                        <div
                                            key={h.assessment_id}
                                            onClick={() => setSelectedResult(h)}
                                            className={`relative group cursor-pointer transition-all duration-300 flex-shrink-0 ${isSelected ? 'opacity-100 scale-105 z-10' : 'opacity-40 hover:opacity-80'}`}
                                            style={{ width: '40px' }}
                                        >
                                            <div
                                                className={`w-full rounded-t-lg transition-all ${colorClass}`}
                                                style={{ height: `${height}%` }}
                                            />
                                            <div className="absolute bottom-0 w-full border-b-2 border-white/10" />
                                            <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 text-[10px] text-slate-400 whitespace-nowrap">
                                                {new Date(h.calculated_at).toLocaleTimeString()}
                                            </div>
                                            <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 bg-black/80 px-2 py-1 rounded text-[10px] text-white opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap border border-white/10">
                                                Score: {Math.round(h.score)}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 mb-8">
                        <div className="lg:col-span-1 glass-panel p-8 rounded-3xl relative overflow-hidden">
                            <div className="absolute -top-20 -right-20 w-40 h-40 bg-gradient-to-br from-purple-500 to-pink-500 opacity-20 rounded-full blur-3xl" />
                            <div className="relative z-10">
                                <div className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-6">Risk Score</div>
                                <div className="flex items-baseline gap-1 mb-4">
                                    <span className={`text-6xl font-black ${getScoreColor(displayResult?.score)}`}>
                                        {displayResult ? Math.round(displayResult.score) : '—'}
                                    </span>
                                    <span className="text-2xl font-bold text-slate-600">%</span>
                                </div>
                                <div className={`inline-flex px-3 py-1 rounded-full text-xs font-bold border ${getRiskBadge(displayResult?.risk_level)}`}>
                                    {(displayResult?.risk_level || 'UNKNOWN').toUpperCase()}
                                </div>
                            </div>
                        </div>

                        <div className="lg:col-span-3 glass-panel p-6 rounded-3xl">
                            <div className="flex justify-between items-start mb-4">
                                <div>
                                    <div className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">Decision</div>
                                    <div className="text-xl font-bold text-white">
                                        {displayResult?.decision ? displayResult.decision : 'Pending'}
                                    </div>
                                </div>
                                <div className="text-right">
                                    <div className="text-xs text-slate-500 mb-1">Action Context</div>
                                    <div className="text-lg font-bold text-purple-400">
                                        {displayResult?.action?.name ?? '—'}
                                    </div>
                                </div>
                            </div>

                            <div className="text-xs text-slate-400 mb-4">
                                Assessments are computed server-side and returned through the SDK. All values reflect real sessions.
                            </div>

                            {assessmentError && (
                                <div className="text-xs text-red-400 mb-3">{assessmentError}</div>
                            )}

                            <div className="flex flex-wrap gap-2">
                                <button
                                    className="px-3 py-2 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded-lg text-xs font-bold"
                                    onClick={requestAssessment}
                                >
                                    Request Assessment
                                </button>
                                <button
                                    className="px-3 py-2 bg-slate-700/50 text-slate-200 border border-white/10 rounded-lg text-xs font-bold"
                                    onClick={async () => {
                                        try {
                                            await kbio.flush({ timeoutMs: 4000 });
                                        } catch (e) {
                                            setAssessmentError(e instanceof Error ? e.message : 'Flush failed');
                                        }
                                    }}
                                >
                                    Flush Payloads
                                </button>
                            </div>
                        </div>
                    </div>

                    <div className="glass-panel p-6 rounded-3xl mb-8">
                        <div className="flex justify-between items-center mb-4">
                            <div>
                                <h3 className="font-bold text-white flex items-center gap-2">
                                    <span>⚡</span> Critical Actions
                                </h3>
                                <p className="text-xs text-slate-400 mt-1">
                                    These actions are wired to the SDK critical_actions config.
                                </p>
                            </div>
                        </div>
                        <div className="flex gap-4">
                            <button
                                id="kbio-transfer-btn"
                                className="px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold rounded-xl shadow-lg shadow-blue-500/20 transition-all transform hover:-translate-y-0.5 active:scale-95"
                                onClick={() => {
                                    alert('Transfer initiated. SDK will tag this critical action.');
                                }}
                            >
                                Transfer Funds
                            </button>
                            <button
                                className="px-6 py-3 bg-slate-700/50 hover:bg-slate-700 text-slate-300 font-bold rounded-xl border border-white/5 transition-all"
                                onClick={() => {
                                    try {
                                        kbio.track('payments.transfer_funds', { amount: 125 });
                                    } catch {
                                        // ignore
                                    }
                                }}
                            >
                                Track Transfer Event
                            </button>
                        </div>
                    </div>

                    <div className="mb-8">
                        <SecurityBreakdown result={displayResult} />
                    </div>

                    <div className="glass-panel rounded-3xl overflow-hidden animate-fade-in-up">
                        <div className="p-6 border-b border-white/5 flex justify-between items-center">
                            <h3 className="font-bold text-white flex items-center gap-2">
                                <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                                Live Collection Stats
                            </h3>
                            <div className="text-xs text-slate-500">Consent: {diagnostics?.privacy.consent_state ?? 'unknown'}</div>
                        </div>
                        <div className="p-6 grid grid-cols-2 md:grid-cols-4 gap-6">
                            <div className="text-center">
                                <div className="text-3xl font-black text-blue-400">{counters.keyboard_events_captured ?? 0}</div>
                                <div className="text-xs text-slate-500">Keyboard Captured</div>
                            </div>
                            <div className="text-center">
                                <div className="text-3xl font-black text-purple-400">{counters.mouse_gestures_captured ?? 0}</div>
                                <div className="text-xs text-slate-500">Mouse Gestures</div>
                            </div>
                            <div className="text-center">
                                <div className="text-3xl font-black text-pink-400">{diagnostics?.transport.sent ?? 0}</div>
                                <div className="text-xs text-slate-500">Payloads Sent</div>
                            </div>
                            <div className="text-center">
                                <div className="text-3xl font-black text-orange-400">{diagnostics?.transport.failed ?? 0}</div>
                                <div className="text-xs text-slate-500">Payload Failures</div>
                            </div>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
