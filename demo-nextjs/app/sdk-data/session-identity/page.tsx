import Link from "next/link";

export default function SessionIdentityPage() {
  return (
    <div className="page">
      <section className="hero">
        <div className="hero-grid">
          <div>
            <span className="badge">Session Identity</span>
            <h1>Stable identity spine with deterministic pulses.</h1>
            <p>
              Every payload is anchored by device_id, session_id, and a monotonic
              session_pulse. Identity is explicit, never scraped from the DOM.
            </p>
            <div className="hero-actions">
              <Link className="btn ghost" href="/sdk-data/features">
                Feature Matrix
              </Link>
              <Link className="btn primary" href="/sdk-data/session-identity">
                Identity Model
              </Link>
              <Link className="btn ghost" href="/sdk-data/continuous-auth">
                Transmission Modes
              </Link>
            </div>
          </div>
          <div className="signal-stack">
            <div className="signal-card">
              <strong>device_id</strong>
              <span>Best-effort persistent across sessions</span>
            </div>
            <div className="signal-card">
              <strong>session_id</strong>
              <span>Per-tab session with reset on reload</span>
            </div>
            <div className="signal-card">
              <strong>session_pulse</strong>
              <span>Incremented once per payload</span>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill">Identity Spine</span>
            <h2>How identity stays consistent.</h2>
          </div>
        </div>
        <div className="stat-grid">
          <div className="stat">
            <strong>device_id</strong>
            <span>Stored in localStorage or IndexedDB when available</span>
          </div>
          <div className="stat">
            <strong>session_id</strong>
            <span>Scoped to the current tab lifetime</span>
          </div>
          <div className="stat">
            <strong>session_pulse</strong>
            <span>Starts at 0, increments on every send</span>
          </div>
          <div className="stat">
            <strong>user ids</strong>
            <span>Optional, set explicitly via identify()</span>
          </div>
        </div>
      </section>

      <section className="section section-split">
        <div>
          <h2>Mermaid session flow.</h2>
          <p>
            Use this diagram in docs or tickets to explain how identities and
            pulses evolve during a session.
          </p>
        </div>
        <pre className="code-block">{`sequenceDiagram
  participant Browser
  participant SDK
  participant Backend

  Browser->>SDK: initialize()
  SDK->>SDK: resolve device_id
  SDK->>SDK: create session_id, pulse=0
  SDK->>Backend: transmit payload (pulse=1)
  SDK->>Backend: transmit payload (pulse=2)
  Browser->>SDK: reset() or tab close
  SDK->>SDK: new session_id, pulse=0`}</pre>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill">Identity Rules</span>
            <h2>Deterministic and privacy safe.</h2>
          </div>
        </div>
        <div className="card-grid">
          <div className="card">
            <h3>No DOM scraping</h3>
            <p>
              The SDK never reads DOM inputs or auth tokens to infer identity.
            </p>
          </div>
          <div className="card">
            <h3>Explicit user linkage</h3>
            <p>
              Integrators provide user ids via identify() when needed.
            </p>
          </div>
          <div className="card">
            <h3>Pulse ordering</h3>
            <p>
              Backend can detect gaps or resets by observing pulse increments.
            </p>
          </div>
        </div>
      </section>

      <section className="section notice">
        <h2>See identity fields in the live payload.</h2>
        <p>
          Open the live console and inspect the identity block at the top of each
          transmission.
        </p>
        <div className="hero-actions">
          <Link className="btn ghost" href="/sdk-data/features">
            Feature Matrix
          </Link>
        </div>
      </section>
    </div>
  );
}
