'use client';

import React, { useEffect, useMemo, useState } from 'react';
import JsonViewer from '@/components/JsonViewer';
import { getKbioBackendOrigin, getKbioStreamUrl } from '@/services/kbio';
import type { KbioAssessment } from '@kbio/web-sdk';

interface SessionSummary {
    session_id: string;
    app_id: string;
    device_id: string;
    first_seen_at: string;
    last_seen_at: string;
    last_pulse: number;
}

interface SessionDetail {
    session: SessionSummary;
    pulses: Array<{ payload_id: string; session_pulse: number; mode: string; action?: string; created_at: string; received_at: string }>;
}

export default function FraudDetectionPage() {
    const [assessments, setAssessments] = useState<KbioAssessment[]>([]);
    const [selectedAssessment, setSelectedAssessment] = useState<KbioAssessment | null>(null);
    const [sessions, setSessions] = useState<SessionSummary[]>([]);
    const [selectedSession, setSelectedSession] = useState<SessionDetail | null>(null);
    const [loadingSessions, setLoadingSessions] = useState(true);
    const [streamStatus, setStreamStatus] = useState<'connecting' | 'open' | 'error'>('connecting');
    const [error, setError] = useState<string | null>(null);

    const streamUrl = useMemo(() => getKbioStreamUrl(), []);
    const backendOrigin = useMemo(() => getKbioBackendOrigin(), []);

    useEffect(() => {
        if (!streamUrl) {
            setError('Missing NEXT_PUBLIC_KBIO_STREAM or NEXT_PUBLIC_KBIO_ENDPOINT');
            setStreamStatus('error');
            return;
        }

        const es = new EventSource(streamUrl);
        es.onopen = () => setStreamStatus('open');
        es.onerror = () => setStreamStatus('error');
        es.onmessage = (event) => {
            try {
                const parsed = JSON.parse(event.data);
                if (parsed.type === 'assessment' && parsed.assessment) {
                    const assessment = parsed.assessment as KbioAssessment;
                    setAssessments(prev => {
                        if (prev.length > 0 && prev[0].assessment_id === assessment.assessment_id) return prev;
                        return [assessment, ...prev].slice(0, 100);
                    });
                }
            } catch {
                // ignore parse errors
            }
        };

        return () => es.close();
    }, [streamUrl]);

    useEffect(() => {
        if (!backendOrigin) {
            setError(prev => prev ?? 'Missing NEXT_PUBLIC_KBIO_ENDPOINT');
            setLoadingSessions(false);
            return;
        }
        fetch(`${backendOrigin}/sessions?limit=50`)
            .then(res => res.json())
            .then(data => {
                setSessions(Array.isArray(data.sessions) ? data.sessions : []);
                setLoadingSessions(false);
            })
            .catch(err => {
                console.error('Failed to load sessions', err);
                setLoadingSessions(false);
            });
    }, [backendOrigin]);

    const totals = {
        sessions: sessions.length,
        assessments: assessments.length,
        lastAssessment: assessments[0]?.calculated_at
    };

    async function loadSessionDetail(sessionId: string) {
        if (!backendOrigin) return;
        try {
            const res = await fetch(`${backendOrigin}/sessions/${sessionId}?limit=100`);
            if (!res.ok) throw new Error('Failed to load session detail');
            const detail = (await res.json()) as SessionDetail;
            setSelectedSession(detail);
        } catch (e) {
            console.error(e);
        }
    }

    return (
        <div className="min-h-screen bg-background p-8">
            <div className="max-w-7xl mx-auto mb-8">
                <div className="flex justify-between items-start">
                    <div>
                        <h1 className="text-4xl font-bold text-white mb-2">Fraud Detection Console</h1>
                        <p className="text-muted-foreground">
                            Live assessments + real session telemetry from your KBio backend.
                        </p>
                    </div>
                    <div className="text-right text-sm text-muted-foreground">
                        <p>Stream: {streamStatus.toUpperCase()}</p>
                        {streamUrl && <p className="truncate max-w-[280px]">{streamUrl}</p>}
                    </div>
                </div>
            </div>

            {error && (
                <div className="max-w-7xl mx-auto mb-6 glass-panel rounded-xl p-4 border border-red-500/30 text-red-300">
                    {error}
                </div>
            )}

            <div className="max-w-7xl mx-auto mb-8 grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="glass-panel rounded-2xl p-6">
                    <p className="text-muted-foreground text-sm mb-1">Active Sessions</p>
                    <p className="text-4xl font-bold text-white">{totals.sessions}</p>
                </div>
                <div className="glass-panel rounded-2xl p-6">
                    <p className="text-muted-foreground text-sm mb-1">Assessments Streamed</p>
                    <p className="text-4xl font-bold text-purple-400">{totals.assessments}</p>
                </div>
                <div className="glass-panel rounded-2xl p-6">
                    <p className="text-muted-foreground text-sm mb-1">Latest Assessment</p>
                    <p className="text-lg font-mono text-white">
                        {totals.lastAssessment ? new Date(totals.lastAssessment).toLocaleTimeString() : '—'}
                    </p>
                </div>
            </div>

            <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-1 space-y-4">
                    <h2 className="text-xl font-bold text-white">Sessions</h2>
                    {loadingSessions ? (
                        <div className="text-muted-foreground">Loading sessions...</div>
                    ) : (
                        <div className="space-y-3 max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
                            {sessions.map(session => (
                                <button
                                    key={session.session_id}
                                    onClick={() => loadSessionDetail(session.session_id)}
                                    className="w-full text-left glass-panel rounded-xl p-4 border border-white/10 hover:border-purple-500/40 transition"
                                >
                                    <div className="text-xs text-slate-500">Session ID</div>
                                    <div className="text-white font-mono text-xs truncate">{session.session_id}</div>
                                    <div className="mt-2 text-xs text-slate-400">Device</div>
                                    <div className="text-white font-mono text-xs truncate">{session.device_id}</div>
                                    <div className="mt-2 flex justify-between text-xs text-slate-500">
                                        <span>Last pulse</span>
                                        <span className="text-purple-300 font-semibold">{session.last_pulse}</span>
                                    </div>
                                </button>
                            ))}
                            {sessions.length === 0 && (
                                <div className="text-muted-foreground">No sessions yet. Start generating telemetry.</div>
                            )}
                        </div>
                    )}

                    {selectedSession && (
                        <div className="glass-panel rounded-xl p-4">
                            <div className="text-sm font-bold text-white mb-2">Session Pulses</div>
                            <div className="space-y-2 max-h-64 overflow-y-auto pr-2 custom-scrollbar">
                                {selectedSession.pulses.map(pulse => (
                                    <div key={pulse.payload_id} className="flex justify-between text-xs text-slate-400">
                                        <span>Pulse {pulse.session_pulse}</span>
                                        <span>{pulse.mode}{pulse.action ? ` • ${pulse.action}` : ''}</span>
                                    </div>
                                ))}
                                {selectedSession.pulses.length === 0 && (
                                    <div className="text-xs text-slate-500">No pulses yet.</div>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                <div className="lg:col-span-2 space-y-4">
                    <h2 className="text-xl font-bold text-white">Assessments</h2>
                    <div className="space-y-3 max-h-[520px] overflow-y-auto pr-2 custom-scrollbar">
                        {assessments.map(assessment => (
                            <button
                                key={assessment.assessment_id}
                                onClick={() => setSelectedAssessment(assessment)}
                                className="w-full text-left glass-panel rounded-xl p-4 border border-white/10 hover:border-emerald-500/40 transition"
                            >
                                <div className="flex justify-between items-center mb-2">
                                    <div className="text-sm font-bold text-white">{assessment.decision ?? 'Assessment'}</div>
                                    <div className="text-xs text-slate-400">{new Date(assessment.calculated_at).toLocaleTimeString()}</div>
                                </div>
                                <div className="flex flex-wrap gap-3 text-xs text-slate-400">
                                    <span>Score: <span className="text-white">{Math.round(assessment.score)}</span></span>
                                    <span>Risk: <span className="text-white">{assessment.risk_level ?? '—'}</span></span>
                                    <span>Session: <span className="text-white font-mono">{assessment.session_id.slice(0, 8)}…</span></span>
                                </div>
                            </button>
                        ))}
                        {assessments.length === 0 && (
                            <div className="text-muted-foreground">No assessments yet. Generate activity in the app.</div>
                        )}
                    </div>

                    {selectedAssessment && (
                        <JsonViewer data={selectedAssessment} title="Assessment JSON" defaultExpanded={false} />
                    )}
                </div>
            </div>
        </div>
    );
}
