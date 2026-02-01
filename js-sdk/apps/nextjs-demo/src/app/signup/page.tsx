'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ComputerDesktopIcon, DevicePhoneMobileIcon, ShieldCheckIcon } from '@heroicons/react/24/outline';
import { useAuth } from '@/contexts/AuthContext';
import { initKbio, kbio } from '@/services/kbio';

type Tab = 'web' | 'mobile';

// Security question options
const SECURITY_QUESTIONS = [
    { id: 'hometown', label: 'What is your hometown?' },
    { id: 'childhood_friend', label: 'Who was your childhood best friend?' },
    { id: 'childhood_school', label: 'What was your childhood school?' },
];

export default function Signup() {
    const router = useRouter();
    const { login: authLogin } = useAuth();
    const [activeTab, setActiveTab] = useState<Tab>('web');
    const [loading, setLoading] = useState(false);
    const [mounted, setMounted] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [showSecurityQuestions, setShowSecurityQuestions] = useState(false);

    // Form State for Web
    const [webData, setWebData] = useState({
        username: '',
        email: '',
        password: '',
        mpin: '',
        confirmMpin: '',
        hometown: '',
        childhood_friend: '',
        childhood_school: '',
    });

    // Form State for Mobile
    const [mobileData, setMobileData] = useState({
        countryCode: '+1',
        phoneNumber: '',
        mpin: '',
        confirmMpin: '',
        hometown: '',
        childhood_friend: '',
        childhood_school: '',
    });

    useEffect(() => { setMounted(true); }, []);

    const handleWebChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setWebData({ ...webData, [e.target.name]: e.target.value });
        setError(null);
    };

    const handleMobileChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        setMobileData({ ...mobileData, [e.target.name]: e.target.value });
        setError(null);
    };

    const validateMpin = (mpin: string, confirmMpin: string): boolean => {
        if (mpin.length !== 4) {
            setError('MPIN must be exactly 4 digits');
            return false;
        }
        if (!/^\d{4}$/.test(mpin)) {
            setError('MPIN must contain only numbers');
            return false;
        }
        if (mpin !== confirmMpin) {
            setError('MPIN and Confirm MPIN do not match');
            return false;
        }
        return true;
    };

    const validateSecurityQuestions = (data: typeof webData | typeof mobileData): boolean => {
        if (!data.hometown.trim() || !data.childhood_friend.trim() || !data.childhood_school.trim()) {
            setError('Please answer all security questions');
            return false;
        }
        return true;
    };

    const handleSignup = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setLoading(true);

        try {
            if (activeTab === 'web') {
                // Validate Web form
                if (!webData.username.trim()) {
                    throw new Error('Username is required');
                }
                if (!webData.email.trim()) {
                    throw new Error('Email is required');
                }
                if (!webData.password.trim()) {
                    throw new Error('Password is required');
                }
                if (!validateMpin(webData.mpin, webData.confirmMpin)) {
                    setLoading(false);
                    return;
                }
                if (!validateSecurityQuestions(webData)) {
                    setLoading(false);
                    return;
                }

                // API call for Web signup
                const apiUrl = process.env.NEXT_PUBLIC_API_URL;
                if (!apiUrl) {
                    throw new Error('Missing NEXT_PUBLIC_API_URL');
                }
                const response = await fetch(`${apiUrl}/v1/auth/signup`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        username: webData.username,
                        email: webData.email,
                        password: webData.password,
                        mpin: webData.mpin,
                        security_questions: {
                            hometown: webData.hometown,
                            childhood_friend: webData.childhood_friend,
                            childhood_school: webData.childhood_school,
                        },
                    }),
                });

                const data = await response.json();
                if (!response.ok) {
                    throw new Error(data.detail || 'Signup failed');
                }

                //Save user session
                try {
                    initKbio();
                    kbio.track('auth.signup', { method: 'password' });
                } catch {
                    // ignore
                }
                authLogin(data.user_id, webData.username, 'signup_password');
                router.push('/dashboard');
            } else {
                // Validate Mobile form
                if (!mobileData.phoneNumber.trim()) {
                    throw new Error('Phone number is required');
                }
                if (!validateMpin(mobileData.mpin, mobileData.confirmMpin)) {
                    setLoading(false);
                    return;
                }
                if (!validateSecurityQuestions(mobileData)) {
                    setLoading(false);
                    return;
                }

                // API call for Mobile signup
                const apiUrl = process.env.NEXT_PUBLIC_API_URL;
                if (!apiUrl) {
                    throw new Error('Missing NEXT_PUBLIC_API_URL');
                }
                const response = await fetch(`${apiUrl}/v1/auth/signup`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        username: `${mobileData.countryCode}${mobileData.phoneNumber}`.replace(/\s/g, ''),
                        phone_number: `${mobileData.countryCode}${mobileData.phoneNumber}`.replace(/\s/g, ''),
                        mpin: mobileData.mpin,
                        security_questions: {
                            hometown: mobileData.hometown,
                            childhood_friend: mobileData.childhood_friend,
                            childhood_school: mobileData.childhood_school,
                        },
                    }),
                });

                const data = await response.json();
                if (!response.ok) {
                    throw new Error(data.detail || 'Signup failed');
                }

                // Save user session
                const phone = `${mobileData.countryCode}${mobileData.phoneNumber}`.replace(/\s/g, '');
                try {
                    initKbio();
                    kbio.track('auth.signup', { method: 'mpin' });
                } catch {
                    // ignore
                }
                authLogin(data.user_id, phone, 'signup_mpin');
                router.push('/dashboard');
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : 'An error occurred');
            setLoading(false);
        }
    };

    if (!mounted) return null;

    return (
        <div className="flex flex-col items-center justify-center min-h-[85vh] py-8">

            <div className="text-center mb-8">
                <h1 className="text-4xl font-extrabold text-white mb-2">Create Account</h1>
                <p className="text-slate-400">Secure, behavioral authentication for the future.</p>
            </div>

            <div className="glass-panel w-full max-w-5xl p-0 rounded-2xl overflow-hidden shadow-2xl flex flex-col md:flex-row min-h-[600px]">

                {/* LEFT SIDE: Visual Selection (The "Tabs") */}
                <div className="md:w-2/5 bg-slate-900/40 p-8 flex flex-col gap-6 border-r border-[rgba(255,255,255,0.05)]">
                    <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-2">Choose Method</h3>

                    <button
                        onClick={() => { setActiveTab('web'); setShowSecurityQuestions(false); }}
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
                            <div className="text-xs text-slate-500 mt-1">Username, password & MPIN with keystroke dynamics.</div>
                        </div>
                    </button>

                    <button
                        onClick={() => { setActiveTab('mobile'); setShowSecurityQuestions(false); }}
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
                            <div className="text-xs text-slate-500 mt-1">Phone number & MPIN with touch analytics.</div>
                        </div>
                    </button>

                    <div className="mt-auto pt-6 border-t border-slate-700/30">
                        <div className="text-xs text-slate-500 flex items-center gap-2">
                            <span className={`w-2 h-2 rounded-full animate-pulse ${activeTab === 'web' ? 'bg-[hsl(262,83%,58%)]' : 'bg-[hsl(330,81%,60%)]'}`}></span>
                            <span>Adaptive Protection Active</span>
                        </div>
                    </div>
                </div>

                {/* RIGHT SIDE: Dynamic Form */}
                <div className="md:w-3/5 p-8 bg-[rgba(15,23,42,0.3)] flex flex-col justify-start overflow-y-auto max-h-[600px]">

                    {error && (
                        <div className="mb-4 p-3 bg-red-500/20 border border-red-500/50 rounded-lg text-red-400 text-sm">
                            {error}
                        </div>
                    )}

                    <form onSubmit={handleSignup} className="space-y-4 animate-fade-in-up">

                        {activeTab === 'web' && (
                            <>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-1">
                                        <label className="text-xs font-semibold text-slate-400 uppercase">Username</label>
                                        <input
                                            name="username" value={webData.username} onChange={handleWebChange}
                                            type="text" placeholder="e.g. cyber_savant"
                                            className="w-full bg-slate-900/50 border border-slate-700 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[hsl(262,83%,58%)] transition-colors"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-xs font-semibold text-slate-400 uppercase">Email</label>
                                        <input
                                            name="email" value={webData.email} onChange={handleWebChange}
                                            type="email" placeholder="you@example.com"
                                            className="w-full bg-slate-900/50 border border-slate-700 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[hsl(262,83%,58%)] transition-colors"
                                        />
                                    </div>
                                </div>

                                <div className="space-y-1">
                                    <label className="text-xs font-semibold text-slate-400 uppercase">Password</label>
                                    <input
                                        name="password" value={webData.password} onChange={handleWebChange}
                                        type="password" placeholder="••••••••"
                                        className="w-full bg-slate-900/50 border border-slate-700 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[hsl(262,83%,58%)] transition-colors"
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-1">
                                        <label className="text-xs font-semibold text-slate-400 uppercase">Set MPIN (4 Digits)</label>
                                        <input
                                            name="mpin" value={webData.mpin} onChange={handleWebChange}
                                            type="password" placeholder="••••" maxLength={4}
                                            className="w-full bg-slate-900/50 border border-slate-700 rounded-lg px-4 py-3 text-white text-center font-mono text-xl tracking-[0.5em] focus:outline-none focus:border-[hsl(262,83%,58%)] transition-colors"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-xs font-semibold text-slate-400 uppercase">Confirm MPIN</label>
                                        <input
                                            name="confirmMpin" value={webData.confirmMpin} onChange={handleWebChange}
                                            type="password" placeholder="••••" maxLength={4}
                                            className="w-full bg-slate-900/50 border border-slate-700 rounded-lg px-4 py-3 text-white text-center font-mono text-xl tracking-[0.5em] focus:outline-none focus:border-[hsl(262,83%,58%)] transition-colors"
                                        />
                                    </div>
                                </div>

                                {/* Security Questions Toggle */}
                                <button
                                    type="button"
                                    onClick={() => setShowSecurityQuestions(!showSecurityQuestions)}
                                    className="w-full flex items-center justify-between p-3 bg-slate-800/50 rounded-lg border border-slate-700 hover:border-slate-600 transition-colors"
                                >
                                    <div className="flex items-center gap-3">
                                        <ShieldCheckIcon className="w-5 h-5 text-[hsl(262,83%,58%)]" />
                                        <span className="text-sm font-medium text-slate-300">Security Questions (Required)</span>
                                    </div>
                                    <span className="text-slate-500 text-xs">{showSecurityQuestions ? '▲' : '▼'}</span>
                                </button>

                                {/* Security Questions */}
                                {showSecurityQuestions && (
                                    <div className="space-y-3 p-4 bg-slate-800/30 rounded-lg border border-slate-700/50 animate-fade-in-up">
                                        {SECURITY_QUESTIONS.map((q) => (
                                            <div key={q.id} className="space-y-1">
                                                <label className="text-xs font-semibold text-slate-400">{q.label}</label>
                                                <input
                                                    name={q.id}
                                                    value={(webData as Record<string, string>)[q.id] || ''}
                                                    onChange={handleWebChange}
                                                    type="text"
                                                    placeholder="Your answer..."
                                                    className="w-full bg-slate-900/50 border border-slate-700 rounded-lg px-4 py-2.5 text-white text-sm focus:outline-none focus:border-[hsl(262,83%,58%)] transition-colors"
                                                />
                                            </div>
                                        ))}
                                    </div>
                                )}

                                <button
                                    id="signupBtn"
                                    disabled={loading}
                                    className="w-full mt-4 bg-gradient-to-r from-[hsl(262,83%,58%)] to-[hsl(280,83%,58%)] hover:from-[hsl(262,83%,64%)] hover:to-[hsl(280,83%,64%)] text-white font-bold py-3.5 rounded-lg shadow-lg shadow-violet-500/30 transition-all transform hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {loading ? 'Creating Account...' : 'Create Web Account'}
                                </button>
                            </>
                        )}

                        {activeTab === 'mobile' && (
                            <>
                                <div className="space-y-1">
                                    <label className="text-xs font-semibold text-slate-400 uppercase">Mobile Number</label>
                                    <div className="flex gap-2">
                                        <select
                                            name="countryCode"
                                            value={mobileData.countryCode}
                                            onChange={handleMobileChange}
                                            className="bg-slate-900/50 border border-slate-700 rounded-lg px-2 py-3 text-white w-24 focus:outline-none focus:border-[hsl(330,81%,60%)]"
                                        >
                                            <option value="+1">+1</option>
                                            <option value="+91">+91</option>
                                            <option value="+44">+44</option>
                                            <option value="+86">+86</option>
                                            <option value="+81">+81</option>
                                        </select>
                                        <input
                                            name="phoneNumber" value={mobileData.phoneNumber} onChange={handleMobileChange}
                                            type="tel" placeholder="98765 43210"
                                            className="flex-1 bg-slate-900/50 border border-slate-700 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[hsl(330,81%,60%)] transition-colors"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-1">
                                        <label className="text-xs font-semibold text-slate-400 uppercase">Set MPIN (4 Digits)</label>
                                        <input
                                            name="mpin" value={mobileData.mpin} onChange={handleMobileChange}
                                            type="password" placeholder="••••" maxLength={4}
                                            className="w-full bg-slate-900/50 border border-slate-700 rounded-lg px-4 py-3 text-white text-center font-mono text-xl tracking-[0.5em] focus:outline-none focus:border-[hsl(330,81%,60%)] transition-colors"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-xs font-semibold text-slate-400 uppercase">Confirm MPIN</label>
                                        <input
                                            name="confirmMpin" value={mobileData.confirmMpin} onChange={handleMobileChange}
                                            type="password" placeholder="••••" maxLength={4}
                                            className="w-full bg-slate-900/50 border border-slate-700 rounded-lg px-4 py-3 text-white text-center font-mono text-xl tracking-[0.5em] focus:outline-none focus:border-[hsl(330,81%,60%)] transition-colors"
                                        />
                                    </div>
                                </div>

                                {/* Security Questions Toggle */}
                                <button
                                    type="button"
                                    onClick={() => setShowSecurityQuestions(!showSecurityQuestions)}
                                    className="w-full flex items-center justify-between p-3 bg-slate-800/50 rounded-lg border border-slate-700 hover:border-slate-600 transition-colors"
                                >
                                    <div className="flex items-center gap-3">
                                        <ShieldCheckIcon className="w-5 h-5 text-[hsl(330,81%,60%)]" />
                                        <span className="text-sm font-medium text-slate-300">Security Questions (Required)</span>
                                    </div>
                                    <span className="text-slate-500 text-xs">{showSecurityQuestions ? '▲' : '▼'}</span>
                                </button>

                                {/* Security Questions */}
                                {showSecurityQuestions && (
                                    <div className="space-y-3 p-4 bg-slate-800/30 rounded-lg border border-slate-700/50 animate-fade-in-up">
                                        {SECURITY_QUESTIONS.map((q) => (
                                            <div key={q.id} className="space-y-1">
                                                <label className="text-xs font-semibold text-slate-400">{q.label}</label>
                                                <input
                                                    name={q.id}
                                                    value={(mobileData as Record<string, string>)[q.id] || ''}
                                                    onChange={handleMobileChange}
                                                    type="text"
                                                    placeholder="Your answer..."
                                                    className="w-full bg-slate-900/50 border border-slate-700 rounded-lg px-4 py-2.5 text-white text-sm focus:outline-none focus:border-[hsl(330,81%,60%)] transition-colors"
                                                />
                                            </div>
                                        ))}
                                    </div>
                                )}

                                <button
                                    id="signupBtn"
                                    disabled={loading}
                                    className="w-full mt-4 bg-gradient-to-r from-[hsl(330,81%,60%)] to-[hsl(350,81%,60%)] hover:from-[hsl(330,81%,65%)] hover:to-[hsl(350,81%,65%)] text-white font-bold py-3.5 rounded-lg shadow-lg shadow-pink-500/30 transition-all transform hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {loading ? 'Creating Account...' : 'Create Mobile ID'}
                                </button>
                            </>
                        )}

                    </form>

                    <div className="mt-6 text-center">
                        <span className="text-sm text-slate-500">Already member? </span>
                        <Link href="/login" className="text-sm font-semibold text-white hover:underline">Log in</Link>
                    </div>

                </div>

            </div>
        </div>
    );
}
