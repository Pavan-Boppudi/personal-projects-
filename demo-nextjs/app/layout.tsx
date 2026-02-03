import "./globals.css";
import Link from "next/link";
import Script from "next/script";
import type { ReactNode } from "react";
import SdkBootstrap from "./components/SdkBootstrap";
import SdkStatusWidget from "./components/SdkStatusWidget";
import NavSessionActions from "./components/NavSessionActions";
import NavLinks from "./components/NavLinks";

export const metadata = {
  title: "KBio Web SDK",
  description: "A multi-signal behavioral telemetry engine for continuous authentication."
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Script src="/env.js" strategy="beforeInteractive" />
        <div className="site">
          <SdkBootstrap />
          <header className="site-header">
            <div className="container nav-shell">
              <Link className="brand" href="/">
                <span className="brand-dot" />
                KBio SignalOS
              </Link>
              <NavLinks />
              <NavSessionActions />
            </div>
          </header>
          <main className="site-main">{children}</main>
          <footer className="site-footer">
            <div className="container footer-grid">
              <div>
                <div className="brand muted">
                  <span className="brand-dot" />
                  KBio SignalOS
                </div>
                <p>
                  Multi-signal behavioral intelligence for continuous authentication and fraud defense.
                </p>
              </div>
              <div className="footer-links">
                <Link href="/sdk-data/features">Feature Matrix</Link>
                <Link href="/sdk-data/session-identity">Identity Model</Link>
                <Link href="/sdk-data/continuous-auth">Transmission Modes</Link>
                <Link href="/sdk-data/demo">SDK Console</Link>
              </div>
              <div className="footer-meta">
                <span>Built for security teams</span>
                <span>Realtime telemetry - Privacy-first</span>
              </div>
            </div>
          </footer>
        </div>
        <SdkStatusWidget />
      </body>
    </html>
  );
}
