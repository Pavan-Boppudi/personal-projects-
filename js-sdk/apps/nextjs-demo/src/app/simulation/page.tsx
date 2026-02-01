'use client';

import React, { useEffect, useState } from 'react';
import JsonViewer from '@/components/JsonViewer';
import { getKbioConfigStatus, getKbioDiagnosticsSafe, getKbioIdentitySafe, initKbio } from '@/services/kbio';
import type { KbioDiagnostics } from '@kbio/web-sdk';

export default function SimulationPage() {
    const [diagnostics, setDiagnostics] = useState<KbioDiagnostics | null>(null);
    const [identity, setIdentity] = useState<ReturnType<typeof getKbioIdentitySafe> | null>(null);
    const [configStatus, setConfigStatus] = useState(getKbioConfigStatus());

    useEffect(() => {
        const status = getKbioConfigStatus();
        setConfigStatus(status);
        if (status.ready) initKbio();

        const interval = setInterval(() => {
            setDiagnostics(getKbioDiagnosticsSafe());
            setIdentity(getKbioIdentitySafe());
        }, 1000);

        return () => clearInterval(interval);
    }, []);

    return (
        <div className="min-h-screen p-8 space-y-8">
            <header className="flex justify-between items-center mb-8">
                <div className="flex items-center space-x-4">
                    <h1 className="text-3xl font-bold text-white tracking-tight">
                        KBio <span className="text-primary">Diagnostics</span>
                    </h1>
                </div>
            </header>

            {!configStatus.ready && (
                <div className="glass-panel rounded-2xl p-6 border border-red-500/30 text-red-300">
                    Missing environment variables: {configStatus.missing.join(', ')}
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="glass-panel rounded-2xl p-6">
                    <div className="text-xs text-slate-500 uppercase font-bold mb-2">Identity</div>
                    {identity ? (
                        <div className="space-y-2 text-sm text-slate-300">
                            <div>Device: <span className="text-white font-mono">{identity.device_id}</span></div>
                            <div>Session: <span className="text-white font-mono">{identity.session_id}</span></div>
                            <div>Pulse: <span className="text-purple-300 font-mono">{identity.session_pulse}</span></div>
                        </div>
                    ) : (
                        <div className="text-slate-500">Waiting for SDK initialization…</div>
                    )}
                </div>

                <div className="glass-panel rounded-2xl p-6">
                    <div className="text-xs text-slate-500 uppercase font-bold mb-2">Transport</div>
                    {diagnostics ? (
                        <div className="space-y-2 text-sm text-slate-300">
                            <div>Queued: <span className="text-white font-mono">{diagnostics.transport.queued}</span></div>
                            <div>Sent: <span className="text-white font-mono">{diagnostics.transport.sent}</span></div>
                            <div>Failed: <span className="text-white font-mono">{diagnostics.transport.failed}</span></div>
                            <div>Consent: <span className="text-white font-mono">{diagnostics.privacy.consent_state}</span></div>
                        </div>
                    ) : (
                        <div className="text-slate-500">No diagnostics yet.</div>
                    )}
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <JsonViewer data={diagnostics} title="Diagnostics JSON" defaultExpanded={false} />
                <JsonViewer data={identity} title="Identity JSON" defaultExpanded={false} />
            </div>
        </div>
    );
}
