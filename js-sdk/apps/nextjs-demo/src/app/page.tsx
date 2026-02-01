'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { getKbioDiagnosticsSafe, getKbioIdentitySafe, initKbio } from '@/services/kbio';

export default function Home() {
  const [liveStats, setLiveStats] = useState({
    pulse: 0,
    keys: 0,
    gestures: 0,
    deviceId: ''
  });

  useEffect(() => {
    const interval = setInterval(() => {
      initKbio();
      const identity = getKbioIdentitySafe();
      const diagnostics = getKbioDiagnosticsSafe();
      if (!identity || !diagnostics) return;
      const counters = diagnostics.counters || {};
      setLiveStats({
        pulse: identity.session_pulse ?? 0,
        keys: counters.keyboard_events_captured ?? 0,
        gestures: counters.mouse_gestures_captured ?? 0,
        deviceId: identity.device_id?.slice(0, 8) ?? ''
      });
    }, 500);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="animate-fade-in-up">
      {/* Hero Section */}
      <div className="relative min-h-[70vh] flex flex-col items-center justify-center text-center px-4 overflow-hidden">
        {/* Background Effects */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-purple-500/20 rounded-full blur-[128px] animate-pulse" />
          <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-pink-500/20 rounded-full blur-[128px] animate-pulse" style={{ animationDelay: '1s' }} />
          <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-blue-500/10 rounded-full blur-[150px]" />
        </div>

        {/* Live Badge */}
        <div className="relative z-10 inline-flex items-center gap-2 px-4 py-2 bg-emerald-500/10 border border-emerald-500/20 rounded-full text-emerald-400 text-xs font-bold uppercase tracking-widest mb-8">
          <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
          KBio is Watching • Device: {liveStats.deviceId || '...'}
        </div>

        {/* Main Headline */}
        <h1 className="relative z-10 text-5xl md:text-7xl lg:text-8xl font-black text-white tracking-tight mb-6 max-w-5xl leading-[1.1]">
          Your <span className="bg-gradient-to-r from-purple-400 via-pink-500 to-red-500 bg-clip-text text-transparent">Behavior</span> Is Your Password
        </h1>

        <p className="relative z-10 text-lg md:text-xl text-slate-400 max-w-2xl mb-10 leading-relaxed">
          KBio uses keystroke dynamics, mouse physics, and device fingerprinting to create an unforgeable behavioral identity. No passwords. No friction. Just you.
        </p>

        {/* CTA Buttons */}
        <div className="relative z-10 flex flex-col sm:flex-row gap-4 mb-12">
          <Link href="/dashboard" className="px-8 py-4 bg-gradient-to-r from-purple-500 to-pink-500 rounded-2xl text-white font-bold text-lg hover:scale-105 transition-all shadow-lg shadow-purple-500/25">
            Open Intelligence Console →
          </Link>
          <Link href="/features" className="px-8 py-4 bg-white/5 border border-white/10 rounded-2xl text-white font-bold text-lg hover:bg-white/10 transition-all">
            Explore Biometric Lab
          </Link>
        </div>

        {/* Live Stats */}
        <div className="relative z-10 flex gap-6 text-center">
          {[
            { label: 'Pulses Sent', value: liveStats.pulse, color: 'text-purple-400' },
            { label: 'Keys Captured', value: liveStats.keys, color: 'text-blue-400' },
            { label: 'Gestures', value: liveStats.gestures, color: 'text-pink-400' }
          ].map((stat, i) => (
            <div key={i} className="glass-panel px-6 py-3 rounded-2xl">
              <div className={`text-2xl font-black ${stat.color}`}>{stat.value}</div>
              <div className="text-[10px] text-slate-500 uppercase">{stat.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Feature Highlights */}
      <div className="py-20">
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl font-black text-white mb-4">The Science of Identity</h2>
          <p className="text-slate-400 max-w-xl mx-auto">
            Every interaction generates behavioral micro-signals that are difficult to replicate.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              icon: '⌨️',
              title: 'Keystroke DNA',
              description: 'Your typing rhythm — dwell time, flight time, and cadence — is as unique as your fingerprint.',
              color: 'from-blue-500/20 to-cyan-500/20',
              border: 'border-blue-500/20'
            },
            {
              icon: '🖱️',
              title: 'Motion Physics',
              description: 'We analyze velocity, jerk, curvature, and micro-tremors in every mouse movement.',
              color: 'from-purple-500/20 to-pink-500/20',
              border: 'border-purple-500/20'
            },
            {
              icon: '📱',
              title: 'Device Fingerprint',
              description: 'Hardware and software signals create a resilient device fingerprint.',
              color: 'from-emerald-500/20 to-teal-500/20',
              border: 'border-emerald-500/20'
            },
            {
              icon: '🧠',
              title: 'Neural Analysis',
              description: 'Our backend engine processes signals in real-time to calculate trust probability.',
              color: 'from-orange-500/20 to-red-500/20',
              border: 'border-orange-500/20'
            }
          ].map((feature, i) => (
            <div
              key={i}
              className={`glass-panel p-8 rounded-3xl border ${feature.border} hover:scale-105 transition-all group`}
            >
              <div className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${feature.color} flex items-center justify-center text-3xl mb-6 group-hover:scale-110 transition-transform`}>
                {feature.icon}
              </div>
              <h3 className="text-xl font-bold text-white mb-3">{feature.title}</h3>
              <p className="text-sm text-slate-400 leading-relaxed">{feature.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Try It Section */}
      <div className="py-20">
        <div className="glass-panel rounded-3xl p-8 md:p-12 text-center bg-gradient-to-br from-purple-500/5 to-pink-500/5 border border-purple-500/10">
          <h2 className="text-3xl md:text-4xl font-black text-white mb-4">Experience It Now</h2>
          <p className="text-slate-400 max-w-xl mx-auto mb-8">
            Every keystroke and mouse movement on this page is being captured and analyzed. Head to the dashboard to see your behavioral profile in real-time.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/signup" className="px-8 py-4 bg-white/10 border border-white/20 rounded-2xl text-white font-bold hover:bg-white/20 transition-all">
              Try Signup Flow
            </Link>
            <Link href="/login" className="px-8 py-4 bg-white/10 border border-white/20 rounded-2xl text-white font-bold hover:bg-white/20 transition-all">
              Try Login Flow
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
