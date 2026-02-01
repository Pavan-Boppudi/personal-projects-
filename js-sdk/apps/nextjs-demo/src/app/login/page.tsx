'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ComputerDesktopIcon, DevicePhoneMobileIcon } from '@heroicons/react/24/outline';
import { useAuth } from '@/contexts/AuthContext';

type Tab = 'web' | 'mobile';

export default function Login() {
    const router = useRouter();
    const { login: authLogin } = useAuth();
    const [activeTab, setActiveTab] = useState<Tab>('web');
    const [loading, setLoading] = useState(false);
    const [mounted, setMounted] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Web login state
    const [webData, setWebData] = useState({ username: '', password: '' });

    // Mobile login state
    const [mobileData, setMobileData] = useState({ countryCode: '+1', phoneNumber: '', mpin: '' });

    useEffect(() => { setMounted(true); }, []);

    const handleWebChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setWebData({ ...webData, [e.target.name]: e.target.value });
        setError(null);
    };

    const handleMobileChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        setMobileData({ ...mobileData, [e.target.name]: e.target.value });
        setError(null);
    };

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setLoading(true);

        try {
            if (activeTab === 'web') {
                // Validate Web form
                if (!webData.username.trim()) {
                    throw new Error('Username is required');
                }
                if (!webData.password.trim()) {
                    throw new Error('Password is required');
                }

                const apiUrl = process.env.NEXT_PUBLIC_API_URL;
                if (!apiUrl) {
                    throw new Error('Missing NEXT_PUBLIC_API_URL');
                }
                // API call for Web login
                const response = await fetch(`${apiUrl}/v1/auth/login`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        username: webData.username,
                        password: webData.password,
                    }),
                });

                const data = await response.json();
                if (!response.ok) {
                    throw new Error(data.detail || 'Login failed');
                }

                // Save user session
                authLogin(data.user_id, webData.username, 'password');

                // SDK will handle analysis fetch automatically via load_result: true

                router.push('/dashboard');
            } else {
                // Validate Mobile form
                if (!mobileData.phoneNumber.trim()) {
                    throw new Error('Phone number is required');
                }
                if (!mobileData.mpin.trim() || mobileData.mpin.length !== 4) {
                    throw new Error('MPIN must be 4 digits');
                }

                // API call for Mobile login
                const apiUrl = process.env.NEXT_PUBLIC_API_URL;
                if (!apiUrl) {
                    throw new Error('Missing NEXT_PUBLIC_API_URL');
                }
                const phoneUsername = `${mobileData.countryCode}${mobileData.phoneNumber}`.replace(/\s/g, '');
                const response = await fetch(`${apiUrl}/v1/auth/login`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        username: phoneUsername,
                        mpin: mobileData.mpin,
                    }),
                });

                const data = await response.json();
                if (!response.ok) {
                    throw new Error(data.detail || 'Login failed');
                }

                // Save user session
                authLogin(data.user_id, phoneUsername, 'mpin');

                // SDK will handle analysis fetch automatically via load_result: true

                router.push('/dashboard');
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : 'An error occurred');
            setLoading(false);
        }
    };

    if (!mounted) return null;

    return (
        <div className="flex flex-col items-center justify-center min-h-[80vh] py-8">

            <div className="text-center mb-8">
                <h1 className="text-4xl font-extrabold text-white mb-2">Welcome Back</h1>
                <p className="text-slate-400">Sign in to access your secure vault.</p>
            </div>

            <div className="glass-panel w-full max-w-4xl p-0 rounded-2xl overflow-hidden shadow-2xl flex flex-col md:flex-row min-h-[450px]">

                {/* LEFT SIDE: Visual Selection (The "Tabs") */}
                <div className="md:w-2/5 bg-slate-900/40 p-8 flex flex-col gap-6 border-r border-[rgba(255,255,255,0.05)]">
                    <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-2">Sign In Method</h3>

                    <button
                        onClick={() => setActiveTab('web')}
                        className={`group flex items-center gap-4 p-4 rounded-xl border transition-all duration-300 text-left relative overflow-hidden
                    ${activeTab === 'web'
                                ? 'bg-slate-800/80 border-[hsl(262,83%,58%)] ring-1 ring-[hsl(262,83%,58%)]'
                                : 'bg-slate-800/30 border-transparent hover:bg-slate-800/50'
                            }`}
                    >
                        <div className={`p-3 rounded-lg transition-colors ${activeTab === 'web' ? 'bg-[hsl(262,83%,58%)] text-white' : 'bg-slate-700 text-slate-400'}`}>
                            <ComputerDesktopIcon className="w-8 h-8" />
                        </div>
                        <div>
                            <div className={`font-bold text-lg ${activeTab === 'web' ? 'text-white' : 'text-slate-300'}`}>Web Access</div>
                            <div className="text-xs text-slate-500 mt-1">Username & password authentication.</div>
                        </div>
                    </button>

                    <button
                        onClick={() => setActiveTab('mobile')}
                        className={`group flex items-center gap-4 p-4 rounded-xl border transition-all duration-300 text-left relative overflow-hidden
                    ${activeTab === 'mobile'
                                ? 'bg-slate-800/80 border-[hsl(330,81%,60%)] ring-1 ring-[hsl(330,81%,60%)]'
                                : 'bg-slate-800/30 border-transparent hover:bg-slate-800/50'
                            }`}
                    >
                        <div className={`p-3 rounded-lg transition-colors ${activeTab === 'mobile' ? 'bg-[hsl(330,81%,60%)] text-white' : 'bg-slate-700 text-slate-400'}`}>
                            <DevicePhoneMobileIcon className="w-8 h-8" />
                        </div>
                        <div>
                            <div className={`font-bold text-lg ${activeTab === 'mobile' ? 'text-white' : 'text-slate-300'}`}>Mobile Connect</div>
                            <div className="text-xs text-slate-500 mt-1">Phone number & MPIN access.</div>
                        </div>
                    </button>

                    <div className="mt-auto pt-6 border-t border-slate-700/30">
                        <div className="text-xs text-slate-500 flex items-center gap-2">
                            <span className={`w-2 h-2 rounded-full animate-pulse ${activeTab === 'web' ? 'bg-[hsl(262,83%,58%)]' : 'bg-[hsl(330,81%,60%)]'}`}></span>
                            <span>Contextual Analysis Active</span>
                        </div>
                    </div>
                </div>

                {/* RIGHT SIDE: Dynamic Form */}
                <div className="md:w-3/5 p-8 bg-[rgba(15,23,42,0.3)] flex flex-col justify-center">

                    {error && (
                        <div className="mb-4 p-3 bg-red-500/20 border border-red-500/50 rounded-lg text-red-400 text-sm">
                            {error}
                        </div>
                    )}

                    <form onSubmit={handleLogin} className="space-y-5 animate-fade-in-up">

                        {activeTab === 'web' && (
                            <>
                                <div className="space-y-2">
                                    <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Username</label>
                                    <input
                                        id="kbio-username"
                                        type="text"
                                        name="username"
                                        value={webData.username}
                                        onChange={handleWebChange}
                                        placeholder="e.g. johndoe"
                                        className="w-full bg-slate-900/50 border border-slate-700/50 rounded-lg px-4 py-3.5 text-white placeholder-slate-600 focus:outline-none focus:border-[hsl(262,83%,58%)] focus:ring-1 focus:ring-[hsl(262,83%,58%)] transition-all"
                                        required
                                    />
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Password</label>
                                    <input
                                        type="password"
                                        name="password"
                                        value={webData.password}
                                        onChange={handleWebChange}
                                        placeholder="••••••••"
                                        className="w-full bg-slate-900/50 border border-slate-700/50 rounded-lg px-4 py-3.5 text-white placeholder-slate-600 focus:outline-none focus:border-[hsl(262,83%,58%)] focus:ring-1 focus:ring-[hsl(262,83%,58%)] transition-all"
                                        required
                                    />
                                </div>

                                <button
                                    id="loginBtn"
                                    className="w-full py-4 bg-gradient-to-r from-[hsl(262,83%,58%)] to-[hsl(280,83%,58%)] hover:from-[hsl(262,83%,64%)] hover:to-[hsl(280,83%,64%)] text-white font-bold rounded-lg shadow-lg shadow-violet-500/20 transition-all transform hover:-translate-y-0.5 mt-2"
                                    disabled={loading}
                                >
                                    {loading ? 'Authenticating...' : 'Sign In'}
                                </button>
                            </>
                        )}

                        {activeTab === 'mobile' && (
                            <>
                                <div className="space-y-2">
                                    <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Mobile Number</label>
                                    <div className="flex gap-2">
                                        <select
                                            name="countryCode"
                                            value={mobileData.countryCode}
                                            onChange={handleMobileChange}
                                            className="bg-slate-900/50 border border-slate-700 rounded-lg px-2 py-3.5 text-white w-24 focus:outline-none focus:border-[hsl(330,81%,60%)]"
                                        >
                                            <option value="+1">+1</option>
                                            <option value="+91">+91</option>
                                            <option value="+44">+44</option>
                                            <option value="+86">+86</option>
                                            <option value="+81">+81</option>
                                        </select>
                                        <input
                                            name="phoneNumber"
                                            value={mobileData.phoneNumber}
                                            onChange={handleMobileChange}
                                            type="tel"
                                            placeholder="98765 43210"
                                            className="flex-1 bg-slate-900/50 border border-slate-700 rounded-lg px-4 py-3.5 text-white placeholder-slate-600 focus:outline-none focus:border-[hsl(330,81%,60%)] transition-colors"
                                        />
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">MPIN (4 Digits)</label>
                                    <input
                                        name="mpin"
                                        value={mobileData.mpin}
                                        onChange={handleMobileChange}
                                        type="password"
                                        placeholder="••••"
                                        maxLength={4}
                                        className="w-full bg-slate-900/50 border border-slate-700 rounded-lg px-4 py-3.5 text-white text-center font-mono text-xl tracking-[0.5em] placeholder-slate-600 focus:outline-none focus:border-[hsl(330,81%,60%)] focus:ring-1 focus:ring-[hsl(330,81%,60%)] transition-all"
                                    />
                                </div>

                                <button
                                    id="loginBtn"
                                    className="w-full py-4 bg-gradient-to-r from-[hsl(330,81%,60%)] to-[hsl(350,81%,60%)] hover:from-[hsl(330,81%,65%)] hover:to-[hsl(350,81%,65%)] text-white font-bold rounded-lg shadow-lg shadow-pink-500/20 transition-all transform hover:-translate-y-0.5 mt-2"
                                    disabled={loading}
                                >
                                    {loading ? 'Authenticating...' : 'Sign In with MPIN'}
                                </button>
                            </>
                        )}

                    </form>

                    <div className="mt-8 pt-6 border-t border-slate-700/30 text-center">
                        <p className="text-sm text-slate-500">
                            Don't have an account? <Link href="/signup" className={`font-semibold hover:underline ${activeTab === 'web' ? 'text-[hsl(262,83%,58%)]' : 'text-[hsl(330,81%,60%)]'}`}>Sign up</Link>
                        </p>
                    </div>
                </div>

            </div>
        </div>
    );
}
