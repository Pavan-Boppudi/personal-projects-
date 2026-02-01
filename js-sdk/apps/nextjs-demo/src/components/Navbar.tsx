'use client';

import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';

export default function Navbar() {
    const { user, logout, isAuthenticated } = useAuth();

    return (
        <nav className="fixed top-0 w-full z-50 border-b border-[rgba(255,255,255,0.08)] bg-[rgba(15,23,42,0.8)] backdrop-blur-md">
            <div className="max-w-6xl mx-auto px-6 py-4 flex justify-between items-center">
                <Link href="/" className="text-xl font-bold text-white flex items-center gap-1">
                    K<span className="text-[hsl(262,83%,58%)]">Bio</span>
                </Link>
                <div className="flex gap-6 items-center">
                    <Link href="/features" className="text-sm font-medium text-slate-300 hover:text-white transition-colors">Features</Link>
                    {isAuthenticated ? (
                        <>
                            <Link href="/dashboard" className="text-sm font-medium text-slate-300 hover:text-white transition-colors">Dashboard</Link>
                            <Link href="/device-fingerprint" className="text-sm font-medium text-slate-300 hover:text-white transition-colors">Fingerprint</Link>
                            <Link href="/continuous-auth" className="text-sm font-medium text-slate-300 hover:text-white transition-colors">Lab</Link>
                            <Link href="/fraud-detection" className="text-sm font-medium text-slate-300 hover:text-white transition-colors">Fraud Detection</Link>
                            <Link href="/live-simulation" className="text-sm font-medium text-slate-300 hover:text-white transition-colors">Live Simulation</Link>
                            <div className="flex items-center gap-4">
                                <span className="text-xs text-slate-400">
                                    {user?.username}
                                </span>
                                <button
                                    onClick={logout}
                                    className="px-4 py-2 bg-red-600/80 hover:bg-red-600 text-white text-sm font-semibold rounded-lg transition-all"
                                >
                                    Logout
                                </button>
                            </div>
                        </>
                    ) : (
                        <>
                            <Link href="/login" className="text-sm font-medium text-slate-300 hover:text-white transition-colors">Login</Link>
                            <Link href="/signup" className="px-4 py-2 bg-[hsl(262,83%,58%)] hover:bg-[hsl(262,83%,64%)] text-white text-sm font-semibold rounded-lg transition-all shadow-lg hover:shadow-[0_0_15px_rgba(139,92,246,0.5)]">
                                Get Started
                            </Link>
                        </>
                    )}
                </div>
            </div>
        </nav>
    );
}
