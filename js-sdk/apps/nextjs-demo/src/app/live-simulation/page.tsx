'use client';

import React, { useEffect, useMemo, useState } from 'react';
import JsonViewer from '@/components/JsonViewer';
import { getKbioStreamUrl } from '@/services/kbio';

type StreamEvent =
    | { type: 'hello'; at: string }
    | { type: 'payload'; at: string; payload: any }
    | { type: 'assessment'; at: string; assessment: any };

export default function LiveSimulationPage() {
    const [events, setEvents] = useState<StreamEvent[]>([]);
    const [selectedEvent, setSelectedEvent] = useState<StreamEvent | null>(null);
    const [status, setStatus] = useState<'connecting' | 'open' | 'error'>('connecting');
    const [error, setError] = useState<string | null>(null);

    const streamUrl = useMemo(() => getKbioStreamUrl(), []);

    useEffect(() => {
        if (!streamUrl) {
            setError('Missing NEXT_PUBLIC_KBIO_STREAM or NEXT_PUBLIC_KBIO_ENDPOINT');
            setStatus('error');
            return;
        }

        const es = new EventSource(streamUrl);
        es.onopen = () => setStatus('open');
        es.onerror = () => setStatus('error');
        es.onmessage = (event) => {
            try {
                const parsed = JSON.parse(event.data) as StreamEvent;
                if (!parsed || !parsed.type) return;
                setEvents(prev => [parsed, ...prev].slice(0, 200));
            } catch {
                // ignore
            }
        };

        return () => es.close();
    }, [streamUrl]);

    const counts = events.reduce(
        (acc, ev) => {
            if (ev.type === 'payload') acc.payloads += 1;
            if (ev.type === 'assessment') acc.assessments += 1;
            return acc;
        },
        { payloads: 0, assessments: 0 }
    );

    return (
        <div className="min-h-screen bg-background p-8">
            <div className="max-w-7xl mx-auto mb-8">
                <h1 className="text-4xl font-bold text-white mb-2">Live Stream</h1>
                <p className="text-muted-foreground">Raw telemetry + assessments from your KBio backend.</p>
                <div className="mt-4 flex gap-4 text-xs text-slate-400">
                    <span>Status: {status.toUpperCase()}</span>
                    {streamUrl && <span className="truncate max-w-[360px]">{streamUrl}</span>}
                </div>
            </div>

            {error && (
                <div className="max-w-7xl mx-auto mb-6 glass-panel rounded-xl p-4 border border-red-500/30 text-red-300">
                    {error}
                </div>
            )}

            <div className="max-w-7xl mx-auto mb-8 grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="glass-panel rounded-2xl p-6">
                    <p className="text-muted-foreground text-sm mb-1">Payload Events</p>
                    <p className="text-4xl font-bold text-white">{counts.payloads}</p>
                </div>
                <div className="glass-panel rounded-2xl p-6">
                    <p className="text-muted-foreground text-sm mb-1">Assessment Events</p>
                    <p className="text-4xl font-bold text-purple-400">{counts.assessments}</p>
                </div>
                <div className="glass-panel rounded-2xl p-6">
                    <p className="text-muted-foreground text-sm mb-1">Total Events</p>
                    <p className="text-4xl font-bold text-emerald-400">{events.length}</p>
                </div>
            </div>

            <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="space-y-4">
                    <h2 className="text-xl font-bold text-white">Event Stream</h2>
                    <div className="space-y-3 max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
                        {events.map((ev, idx) => (
                            <button
                                key={`${ev.type}-${idx}`}
                                onClick={() => setSelectedEvent(ev)}
                                className="w-full text-left glass-panel rounded-xl p-4 border border-white/10 hover:border-purple-500/40 transition"
                            >
                                <div className="flex justify-between items-center mb-2">
                                    <div className="text-xs text-slate-500">{new Date(ev.at).toLocaleTimeString()}</div>
                                    <div className="text-xs text-slate-400 uppercase">{ev.type}</div>
                                </div>
                                <div className="text-sm text-white">
                                    {ev.type === 'payload' && 'Telemetry payload received'}
                                    {ev.type === 'assessment' && 'Assessment computed'}
                                    {ev.type === 'hello' && 'Stream connected'}
                                </div>
                            </button>
                        ))}
                        {events.length === 0 && (
                            <div className="text-muted-foreground">No events yet. Start interacting with the app.</div>
                        )}
                    </div>
                </div>

                <div className="space-y-4">
                    <h2 className="text-xl font-bold text-white">Event Payload</h2>
                    {selectedEvent ? (
                        <JsonViewer data={selectedEvent} title="Stream Event" defaultExpanded />
                    ) : (
                        <div className="glass-panel rounded-xl p-6 text-slate-400">Select an event to inspect JSON.</div>
                    )}
                </div>
            </div>
        </div>
    );
}
