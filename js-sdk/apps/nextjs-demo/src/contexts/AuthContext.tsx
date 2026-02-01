'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { kbio, hashIdentifier, initKbio } from '@/services/kbio';

interface User {
    id: string;
    username: string;
}

interface AuthContextType {
    user: User | null;
    login: (userId: string, username: string, method?: string) => void;
    logout: () => void;
    isAuthenticated: boolean;
    isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const router = useRouter();
    const pathname = usePathname();

    // Load user from localStorage on mount
    useEffect(() => {
        const storedUser = localStorage.getItem('kbio_user');
        if (storedUser) {
            try {
                setUser(JSON.parse(storedUser));
            } catch (e) {
                console.error("Failed to parse user from local storage", e);
            }
        }
        setIsLoading(false);
    }, []);

    // Check authentication for protected routes
    useEffect(() => {
        if (isLoading) return; // Wait for loading to finish

        const protectedRoutes = ['/dashboard', '/features'];
        const isProtectedRoute = protectedRoutes.some(route => pathname?.startsWith(route));

        if (isProtectedRoute && !user) {
            router.push('/login');
        }
    }, [pathname, user, router, isLoading]);

    const login = (userId: string, username: string, method?: string) => {
        const newUser = { id: userId, username };
        setUser(newUser);
        localStorage.setItem('kbio_user', JSON.stringify(newUser));

        // KBio SDK: associate hashed identity and track login event
        try {
            initKbio();
            kbio.identify({
                user_id_hash: hashIdentifier(userId),
                user_handle_hash: hashIdentifier(username)
            });
            kbio.track('auth.login', { method: method ?? 'unknown' });
        } catch (e) {
            console.warn('KBio identify failed', e);
        }
    };

    const logout = () => {
        try {
            initKbio();
            kbio.track('auth.logout');
            kbio.clearIdentity();
        } catch (e) {
            console.warn('KBio logout cleanup failed', e);
        }

        setUser(null);
        localStorage.removeItem('kbio_user');
        router.push('/login');
    };

    return (
        <AuthContext.Provider value={{
            user,
            login,
            logout,
            isAuthenticated: !!user,
            isLoading
        }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
}
