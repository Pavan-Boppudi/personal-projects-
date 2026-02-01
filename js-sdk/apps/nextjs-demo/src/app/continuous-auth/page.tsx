'use client';

import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { getKbioConfigStatus, getKbioDiagnosticsSafe, getKbioIdentitySafe, initKbio, kbio } from '@/services/kbio';

interface Target {
    id: number;
    x: number;
    y: number;
    size: number;
    createdAt: number;
}

interface GameStats {
    score: number;
    clicks: number;
    hits: number;
    misses: number;
    avgReactionTime: number;
    reactionTimes: number[];
}

interface KBioMetrics {
    score: number;
    riskLevel: string;
    decision: string;
    keystrokes: number;
    gestures: number;
    payloadsSent: number;
    sessionPulse: number;
    consent: string;
}

export default function ContinuousAuthPage() {
    const router = useRouter();
    const { isAuthenticated, isLoading, user } = useAuth();
    const configStatus = getKbioConfigStatus();

    // Typing Zone State
    const [text, setText] = useState('');
    const [wpm, setWpm] = useState(0);
    const [startTime, setStartTime] = useState<number | null>(null);

    // Game State
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [gameActive, setGameActive] = useState(false);
    const [gameTime, setGameTime] = useState(30);
    const [targets, setTargets] = useState<Target[]>([]);
    const [stats, setStats] = useState<GameStats>({
        score: 0,
        clicks: 0,
        hits: 0,
        misses: 0,
        avgReactionTime: 0,
        reactionTimes: []
    });

    // KBio Metrics
    const [metrics, setMetrics] = useState<KBioMetrics>({
        score: 0,
        riskLevel: 'unknown',
        decision: 'pending',
        keystrokes: 0,
        gestures: 0,
        payloadsSent: 0,
        sessionPulse: 0,
        consent: 'unknown'
    });

    // Auth redirect
    useEffect(() => {
        if (!isLoading && !isAuthenticated) {
            router.push('/login');
        }
    }, [isAuthenticated, isLoading, router]);

    // Fetch KBio metrics + listen for assessment responses from telemetry
    useEffect(() => {
        const configStatus = getKbioConfigStatus();
        if (!configStatus.ready) return;
        initKbio();
        const unsub = kbio.on('assessment_received', (payload) => {
            const assessment = payload as any;
            if (!assessment) return;
            setMetrics(prev => ({
                ...prev,
                score: assessment.score ?? prev.score,
                riskLevel: assessment.risk_level ?? prev.riskLevel,
                decision: assessment.decision ?? prev.decision
            }));
        });

        const interval = setInterval(() => {
            const diagnostics = getKbioDiagnosticsSafe();
            const identity = getKbioIdentitySafe();
            if (!diagnostics || !identity) return;
            const counters = diagnostics.counters || {};
            setMetrics(prev => ({
                ...prev,
                keystrokes: counters.keyboard_events_captured ?? 0,
                gestures: counters.mouse_gestures_captured ?? 0,
                payloadsSent: diagnostics.transport.sent ?? 0,
                sessionPulse: identity.session_pulse ?? 0,
                consent: diagnostics.privacy.consent_state ?? 'unknown'
            }));
        }, 1000);

        return () => {
            clearInterval(interval);
            unsub();
        };
    }, [user]);

    // Calculate WPM
    useEffect(() => {
        if (startTime && text.length > 0) {
            const timeElapsed = (Date.now() - startTime) / 1000 / 60; // minutes
            const words = text.trim().split(/\s+/).filter(w => w.length > 0).length;
            setWpm(Math.round(words / Math.max(timeElapsed, 0.01)));
        }
    }, [text, startTime]);

    const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        if (!startTime && e.target.value.length > 0) {
            setStartTime(Date.now());
        }
        setText(e.target.value);
    };

    // Game Logic
    const spawnTarget = useCallback(() => {
        if (!canvasRef.current) return;
        const canvas = canvasRef.current;
        const padding = 40;
        const size = Math.max(20, 50 - Math.floor(stats.score / 3)); // Shrink as score increases

        const newTarget: Target = {
            id: Date.now(),
            x: padding + Math.random() * (canvas.width - 2 * padding - size),
            y: padding + Math.random() * (canvas.height - 2 * padding - size),
            size,
            createdAt: Date.now()
        };

        setTargets(prev => [...prev, newTarget]);
    }, [stats.score]);

    const startGame = () => {
        setGameActive(true);
        setGameTime(30);
        setTargets([]);
        setStats({
            score: 0,
            clicks: 0,
            hits: 0,
            misses: 0,
            avgReactionTime: 0,
            reactionTimes: []
        });
    };

    // Game timer and spawn logic
    useEffect(() => {
        if (!gameActive) return;

        const spawnInterval = setInterval(() => {
            if (targets.length < 3) {
                spawnTarget();
            }
        }, 800);

        const timerInterval = setInterval(() => {
            setGameTime(prev => {
                if (prev <= 1) {
                    setGameActive(false);
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);

        // Remove old targets (missed)
        const cleanupInterval = setInterval(() => {
            setTargets(prev => {
                const now = Date.now();
                const missed = prev.filter(t => now - t.createdAt > 2500);
                if (missed.length > 0) {
                    setStats(s => ({ ...s, misses: s.misses + missed.length }));
                }
                return prev.filter(t => now - t.createdAt <= 2500);
            });
        }, 100);

        return () => {
            clearInterval(spawnInterval);
            clearInterval(timerInterval);
            clearInterval(cleanupInterval);
        };
    }, [gameActive, targets.length, spawnTarget]);

    // Draw game
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Clear canvas
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Draw grid pattern
        ctx.strokeStyle = 'rgba(139, 92, 246, 0.1)';
        ctx.lineWidth = 1;
        for (let i = 0; i < canvas.width; i += 30) {
            ctx.beginPath();
            ctx.moveTo(i, 0);
            ctx.lineTo(i, canvas.height);
            ctx.stroke();
        }
        for (let i = 0; i < canvas.height; i += 30) {
            ctx.beginPath();
            ctx.moveTo(0, i);
            ctx.lineTo(canvas.width, i);
            ctx.stroke();
        }

        // Draw targets
        targets.forEach(target => {
            const age = Date.now() - target.createdAt;
            const opacity = Math.max(0.3, 1 - age / 2500);

            // Outer glow
            const gradient = ctx.createRadialGradient(
                target.x + target.size / 2, target.y + target.size / 2, 0,
                target.x + target.size / 2, target.y + target.size / 2, target.size
            );
            gradient.addColorStop(0, `rgba(139, 92, 246, ${opacity})`);
            gradient.addColorStop(0.7, `rgba(236, 72, 153, ${opacity * 0.5})`);
            gradient.addColorStop(1, 'transparent');

            ctx.beginPath();
            ctx.arc(target.x + target.size / 2, target.y + target.size / 2, target.size, 0, Math.PI * 2);
            ctx.fillStyle = gradient;
            ctx.fill();

            // Inner circle
            ctx.beginPath();
            ctx.arc(target.x + target.size / 2, target.y + target.size / 2, target.size * 0.4, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255, 255, 255, ${opacity * 0.9})`;
            ctx.fill();
        });

        // Idle message
        if (!gameActive && gameTime === 30) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
            ctx.font = '18px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('Click "Start Game" to begin', canvas.width / 2, canvas.height / 2);
        }

        // Game over message
        if (!gameActive && gameTime === 0) {
            ctx.fillStyle = 'rgba(139, 92, 246, 0.9)';
            ctx.font = 'bold 24px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(`Game Over! Score: ${stats.score}`, canvas.width / 2, canvas.height / 2);
            ctx.font = '16px sans-serif';
            ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
            ctx.fillText(`Accuracy: ${stats.clicks > 0 ? Math.round((stats.hits / stats.clicks) * 100) : 0}%`, canvas.width / 2, canvas.height / 2 + 30);
        }
    }, [targets, gameActive, gameTime, stats]);

    const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (!gameActive) return;

        const canvas = canvasRef.current;
        if (!canvas) return;

        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        setStats(s => ({ ...s, clicks: s.clicks + 1 }));

        // Check if clicked on a target
        let hitTarget: Target | null = null;
        for (const target of targets) {
            const centerX = target.x + target.size / 2;
            const centerY = target.y + target.size / 2;
            const distance = Math.sqrt((x - centerX) ** 2 + (y - centerY) ** 2);

            if (distance <= target.size) {
                hitTarget = target;
                break;
            }
        }

        if (hitTarget) {
            const reactionTime = Date.now() - hitTarget.createdAt;
            setStats(s => {
                const newReactionTimes = [...s.reactionTimes, reactionTime];
                const avgReaction = Math.round(newReactionTimes.reduce((a, b) => a + b, 0) / newReactionTimes.length);
                return {
                    ...s,
                    score: s.score + 1,
                    hits: s.hits + 1,
                    reactionTimes: newReactionTimes,
                    avgReactionTime: avgReaction
                };
            });
            setTargets(prev => prev.filter(t => t.id !== hitTarget!.id));
            try {
                initKbio();
                kbio.track('game.hit', { duration_ms: reactionTime, score: stats.score + 1 });
            } catch {
                // ignore tracking errors
            }
        } else {
            try {
                initKbio();
                kbio.track('game.miss');
            } catch {
                // ignore tracking errors
            }
        }
    };

    const getScoreColor = (score: number) => {
        if (score >= 80) return 'text-emerald-400';
        if (score >= 60) return 'text-yellow-400';
        if (score >= 40) return 'text-orange-400';
        return 'text-slate-500';
    };

    if (isLoading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <div className="w-12 h-12 border-4 border-purple-500 border-t-transparent rounded-full animate-spin" />
            </div>
        );
    }

    return (
        <div className="animate-fade-in-up min-h-screen pb-12">
            {!configStatus.ready && (
                <div className="mb-6 glass-panel rounded-xl p-4 border border-red-500/30 text-red-300">
                    Missing environment variables: {configStatus.missing.join(', ')}
                </div>
            )}
            {/* Header */}
            <header className="mb-8">
                <div className="flex items-center gap-3 mb-2">
                    <div className="w-3 h-3 bg-purple-500 rounded-full animate-pulse" />
                    <span className="text-xs font-mono text-purple-400 uppercase tracking-widest">Continuous Authentication</span>
                </div>
                <h1 className="text-4xl md:text-5xl font-black text-white tracking-tight mb-2">Behavior Lab</h1>
                <p className="text-slate-400 max-w-xl">
                    Type freely and play the target game while KBio collects your unique behavioral biometrics.
                </p>
            </header>

            {/* Real-time Metrics Bar */}
            <div className="glass-panel rounded-2xl p-4 mb-8 grid grid-cols-2 md:grid-cols-5 gap-4">
                <div className="text-center">
                    <div className={`text-3xl font-black ${getScoreColor(metrics.score)}`}>
                        {Math.round(metrics.score)}%
                    </div>
                    <div className="text-xs text-slate-500">Risk Score • {metrics.riskLevel}</div>
                </div>
                <div className="text-center">
                    <div className="text-3xl font-black text-blue-400">{metrics.keystrokes}</div>
                    <div className="text-xs text-slate-500">Keystrokes</div>
                </div>
                <div className="text-center">
                    <div className="text-3xl font-black text-purple-400">{metrics.gestures}</div>
                    <div className="text-xs text-slate-500">Gestures</div>
                </div>
                <div className="text-center">
                    <div className="text-3xl font-black text-pink-400">{metrics.payloadsSent}</div>
                    <div className="text-xs text-slate-500">Payloads Sent</div>
                </div>
                <div className="text-center">
                    <div className="text-3xl font-black text-emerald-400">#{metrics.sessionPulse}</div>
                    <div className="text-xs text-slate-500">Session Pulse</div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Typing Zone */}
                <div className="glass-panel rounded-3xl p-6">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-lg font-bold text-white flex items-center gap-2">
                            <span>⌨️</span> Typing Zone
                        </h2>
                        <div className="flex gap-4 text-xs">
                            <div className="flex items-center gap-1">
                                <span className="text-slate-500">WPM:</span>
                                <span className="text-cyan-400 font-bold">{wpm}</span>
                            </div>
                            <div className="flex items-center gap-1">
                                <span className="text-slate-500">Chars:</span>
                                <span className="text-white font-mono">{text.length}</span>
                            </div>
                        </div>
                    </div>

                    <div className="mb-4 text-xs text-slate-400 italic">
                        💡 Write about your day, tell a story, or type anything you like...
                    </div>

                    <textarea
                        value={text}
                        onChange={handleTextChange}
                        placeholder="Start typing here to collect keystroke dynamics..."
                        className="w-full h-64 bg-slate-900/50 border border-white/10 rounded-xl p-4 text-white placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-purple-500/50 resize-none font-mono text-sm"
                    />

                    <div className="mt-4 flex gap-2 flex-wrap">
                        <button
                            onClick={() => setText('')}
                            className="px-3 py-1.5 bg-slate-700/50 hover:bg-slate-700 text-slate-300 text-xs rounded-lg transition-all"
                        >
                            Clear
                        </button>
                        <button
                            onClick={() => { setText(''); setStartTime(null); setWpm(0); }}
                            className="px-3 py-1.5 bg-slate-700/50 hover:bg-slate-700 text-slate-300 text-xs rounded-lg transition-all"
                        >
                            Reset Timer
                        </button>
                    </div>
                </div>

                {/* Target Click Game */}
                <div className="glass-panel rounded-3xl p-6">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-lg font-bold text-white flex items-center gap-2">
                            <span>🎯</span> Target Game
                        </h2>
                        <div className="flex gap-4 text-xs">
                            <div className="flex items-center gap-1">
                                <span className="text-slate-500">Time:</span>
                                <span className={`font-bold ${gameTime <= 10 ? 'text-red-400' : 'text-white'}`}>{gameTime}s</span>
                            </div>
                            <div className="flex items-center gap-1">
                                <span className="text-slate-500">Score:</span>
                                <span className="text-emerald-400 font-bold">{stats.score}</span>
                            </div>
                        </div>
                    </div>

                    <canvas
                        ref={canvasRef}
                        width={500}
                        height={300}
                        onClick={handleCanvasClick}
                        className="w-full rounded-xl cursor-crosshair border border-white/10"
                        style={{ aspectRatio: '5/3' }}
                    />

                    <div className="mt-4 grid grid-cols-4 gap-2 text-center text-xs">
                        <div>
                            <div className="text-lg font-bold text-white">{stats.hits}</div>
                            <div className="text-slate-500">Hits</div>
                        </div>
                        <div>
                            <div className="text-lg font-bold text-red-400">{stats.misses}</div>
                            <div className="text-slate-500">Missed</div>
                        </div>
                        <div>
                            <div className="text-lg font-bold text-cyan-400">
                                {stats.clicks > 0 ? Math.round((stats.hits / stats.clicks) * 100) : 0}%
                            </div>
                            <div className="text-slate-500">Accuracy</div>
                        </div>
                        <div>
                            <div className="text-lg font-bold text-purple-400">{stats.avgReactionTime || '—'}ms</div>
                            <div className="text-slate-500">Avg React</div>
                        </div>
                    </div>

                    <div className="mt-4">
                        <button
                            onClick={startGame}
                            disabled={gameActive}
                            className={`w-full py-3 rounded-xl font-bold text-sm transition-all ${gameActive
                                ? 'bg-slate-700 text-slate-400 cursor-not-allowed'
                                : 'bg-gradient-to-r from-purple-600 to-pink-600 text-white hover:from-purple-500 hover:to-pink-500 shadow-lg hover:shadow-purple-500/25'
                                }`}
                        >
                            {gameActive ? `Game in Progress... ${gameTime}s` : gameTime === 0 ? 'Play Again' : 'Start Game'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
