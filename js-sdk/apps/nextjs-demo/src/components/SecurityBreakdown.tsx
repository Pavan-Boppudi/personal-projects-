import React from 'react';
import type { KbioAssessment } from '@kbio/web-sdk';

interface SecurityBreakdownProps {
    result: KbioAssessment | null;
}

function scoreColor(score: number) {
    if (score >= 80) return 'text-emerald-400';
    if (score >= 60) return 'text-yellow-400';
    if (score >= 40) return 'text-orange-400';
    return 'text-red-400';
}

export default function SecurityBreakdown({ result }: SecurityBreakdownProps) {
    if (!result) return null;

    return (
        <div className="space-y-6 animate-fade-in-up">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div>
                    <h3 className="text-xl font-bold text-white flex items-center gap-2">
                        <span className="w-2 h-2 bg-purple-500 rounded-full animate-ping" />
                        Assessment Summary
                    </h3>
                    <div className="text-xs text-slate-500 font-mono mt-1">
                        {result.assessment_id} • {new Date(result.calculated_at).toLocaleTimeString()}
                    </div>
                </div>
                <div className="flex gap-2 flex-wrap">
                    {result.risk_level && (
                        <span className="px-3 py-1 rounded-full text-xs font-bold border border-purple-500/30 text-purple-300 bg-purple-500/10">
                            {result.risk_level.toUpperCase()}
                        </span>
                    )}
                    {result.decision && (
                        <span className="px-3 py-1 rounded-full text-xs font-bold border border-emerald-500/30 text-emerald-300 bg-emerald-500/10">
                            {result.decision.toUpperCase()}
                        </span>
                    )}
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="glass-panel p-6 rounded-3xl">
                    <div className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3">Risk Score</div>
                    <div className={`text-5xl font-black ${scoreColor(result.score)}`}>{Math.round(result.score)}%</div>
                    <div className="text-xs text-slate-500 mt-2">Score scale: 0–100</div>
                </div>
                <div className="glass-panel p-6 rounded-3xl">
                    <div className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3">Session</div>
                    <div className="text-sm text-slate-400 mb-1">Session ID</div>
                    <div className="text-white font-mono text-xs break-all">{result.session_id}</div>
                    <div className="text-sm text-slate-400 mt-3 mb-1">Device ID</div>
                    <div className="text-white font-mono text-xs break-all">{result.device_id}</div>
                </div>
                <div className="glass-panel p-6 rounded-3xl">
                    <div className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3">Action Context</div>
                    <div className="text-sm text-slate-400">{result.action?.name ?? '—'}</div>
                    {result.action?.id && (
                        <div className="text-xs text-slate-500 mt-2">{result.action.id}</div>
                    )}
                </div>
            </div>

            <div className="glass-panel p-6 rounded-3xl">
                <div className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4">Top Factors</div>
                {result.top_factors && result.top_factors.length > 0 ? (
                    <div className="space-y-3">
                        {result.top_factors.map((factor, i) => (
                            <div key={`${factor.signal}-${i}`} className="flex items-center justify-between gap-4">
                                <div>
                                    <div className="text-sm text-white font-semibold">{factor.signal}</div>
                                    <div className="text-xs text-slate-400">{factor.summary}</div>
                                </div>
                                <div className="text-xs text-slate-400 font-mono">{Math.round(factor.weight * 100)}%</div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="text-xs text-slate-500">No factor breakdown available yet.</div>
                )}
            </div>
        </div>
    );
}
