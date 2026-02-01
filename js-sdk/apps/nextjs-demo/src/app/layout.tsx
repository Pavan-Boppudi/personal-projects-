import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AuthProvider } from '@/contexts/AuthContext';
import Navbar from '@/components/Navbar';
import SdkStatusWidget from '@/components/SdkStatusWidget';
import KbioInit from '@/components/KbioInit';

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "KBio Next.js Demo",
  description: "Secure, behavioral authentication.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <AuthProvider>
          <KbioInit />

          <Navbar />

          <main className="flex-1 w-full max-w-6xl mx-auto px-6 pt-24 min-h-screen flex flex-col">
            {children}
          </main>

          <SdkStatusWidget />
        </AuthProvider>
      </body>
    </html>
  );
}
