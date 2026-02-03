"use client";

import Link from "next/link";
import { useEffect } from "react";
import { getSdk } from "./lib/kbio";
import SignalLab from "./components/SignalLab";

export default function HomePage() {
  useEffect(() => {
    getSdk();
  }, []);

  return (
    <div className="page">
      <section className="hero home-hero">
        <div className="signal-banner">KBIO IS WATCHING • DEVICE: C9827D57</div>
        <div className="hero-grid">
          <div>
            <span className="badge">KBio SignalOS</span>
            <h1 className="hero-title">
              Your <span className="hero-emphasis">Behavior</span> Is Your Password
            </h1>
            <p>
              KBio fuses keystroke dynamics, mouse physics, and device
              fingerprinting into an unforgeable behavioral identity. No
              passwords. No friction. Just you.
            </p>
            <div className="hero-actions">
              <Link className="btn primary" href="/sdk-data/demo">
                Open Intelligence Console
              </Link>
              <Link className="btn ghost" href="/sdk-data/features">
                Explore Biometric Lab
              </Link>
              <Link className="btn ghost" href="/bot-detection">
                Bot Detection
              </Link>
            </div>
          </div>
          <div className="signal-stack">
            <div className="signal-card">
              <strong>Identity Genome</strong>
              <span>Device spine + behavior cadence + network context</span>
            </div>
            <div className="signal-card">
              <strong>Fraud ring graph</strong>
              <span>Cross-session correlation and device reuse detection</span>
            </div>
            <div className="signal-card">
              <strong>Continuous auth</strong>
              <span>Live pulses every N seconds or critical action triggers</span>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill">Science of Identity</span>
            <h2>The science of identity.</h2>
            <p>
              Every interaction generates thousands of micro-signals that are
              impossible to replicate.
            </p>
          </div>
        </div>
        <div className="science-grid">
          <div className="science-card">
            <div className="science-icon" data-tone="blue">
              <span>K</span>
            </div>
            <h3>Keystroke DNA</h3>
            <p>
              Typing rhythm, dwell, and flight time map a behavioral fingerprint
              without recording content.
            </p>
          </div>
          <div className="science-card">
            <div className="science-icon" data-tone="violet">
              <span>M</span>
            </div>
            <h3>Motion physics</h3>
            <p>
              Velocity, curvature, and micro-tremors in every pointer movement
              form a second identity layer.
            </p>
          </div>
          <div className="science-card">
            <div className="science-icon" data-tone="green">
              <span>D</span>
            </div>
            <h3>Device fingerprint</h3>
            <p>
              Hardware + software signals create a cryptographic spine for each
              device and session.
            </p>
          </div>
          <div className="science-card">
            <div className="science-icon" data-tone="orange">
              <span>AI</span>
            </div>
            <h3>Neural analysis</h3>
            <p>
              The backend engine scores trust probability in real-time and flags
              anomalies instantly.
            </p>
          </div>
        </div>
      </section>

      <section className="section section-split">
        <div>
          <h2>Fraud ring intelligence.</h2>
          <p>
            Identify shared devices, reused behavior patterns, and impossible
            travel by correlating signals across sessions and accounts. The
            backend builds the graph; the SDK feeds it.
          </p>
          <div className="hero-actions">
            <Link className="btn ghost" href="/sdk-data/continuous-auth">
              Transmission Modes
            </Link>
            <Link className="btn ghost" href="/sdk-data/device-fingerprint">
              Device Telemetry
            </Link>
            <Link className="btn ghost" href="/deep-ai">
              Deep AI Vectors
            </Link>
          </div>
        </div>
        <div className="timeline">
          <div className="timeline-item">
            <strong>1. Capture</strong>
            <span>Behavior, device, network, and location signals.</span>
          </div>
          <div className="timeline-item">
            <strong>2. Correlate</strong>
            <span>Backend links sessions to shared fingerprints.</span>
          </div>
          <div className="timeline-item">
            <strong>3. Detect</strong>
            <span>Graph anomalies reveal botnets and account sharing.</span>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill">Signal Flow</span>
            <h2>How a session is assembled.</h2>
          </div>
        </div>
        <div className="card-grid">
          <div className="card">
            <h3>Resolve identity</h3>
            <p>Device id, session id, and pulse initialize instantly.</p>
          </div>
          <div className="card">
            <h3>Collect biometrics</h3>
            <p>Keyboard and pointer tuples stream into the buffer.</p>
          </div>
          <div className="card">
            <h3>Transmit</h3>
            <p>Continuous auth or critical actions trigger payloads.</p>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill">Scenario Pages</span>
            <h2>Test real workflows.</h2>
          </div>
        </div>
        <div className="card-grid">
          <div className="card">
            <span className="tag">Login</span>
            <h3>Single event auth</h3>
            <p>Capture biometric context and send on login submit.</p>
            <Link className="btn ghost" href="/sdk-data/login">
              Open Login
            </Link>
          </div>
          <div className="card">
            <span className="tag">Signup</span>
            <h3>Onboarding capture</h3>
            <p>Observe new user behavior and verify payload integrity.</p>
            <Link className="btn ghost" href="/sdk-data/signup">
              Open Signup
            </Link>
          </div>
          <div className="card">
            <span className="tag">Dashboard</span>
            <h3>Continuous auth</h3>
            <p>Stay active and watch session pulses increment.</p>
            <Link className="btn ghost" href="/sdk-data/dashboard">
              Open Dashboard
            </Link>
          </div>
          <div className="card">
            <span className="tag">Transfer</span>
            <h3>Hybrid mode</h3>
            <p>Critical action payloads plus continuous monitoring.</p>
            <Link className="btn ghost" href="/sdk-data/transfer">
              Open Transfer
            </Link>
          </div>
          <div className="card">
            <span className="tag">Lab</span>
            <h3>Signal lab</h3>
            <p>Live keyboard and pointer capture with visual traces.</p>
            <Link className="btn ghost" href="/sdk-data/lab">
              Open Lab
            </Link>
          </div>
        </div>
      </section>

      <section className="section lab-section">
        <SignalLab />
      </section>

      <section className="section notice">
        <h2>Ready for the live payload stream?</h2>
        <p>
          Open the console to inspect full telemetry envelopes and verify every
          signal class in real time.
        </p>
        <div className="hero-actions">
          <Link className="btn primary" href="/sdk-data/demo">
            Open Live Console
          </Link>
          <Link className="btn ghost" href="/sdk-data/features">
            View Feature Matrix
          </Link>
        </div>
      </section>

    </div>
  );
}
