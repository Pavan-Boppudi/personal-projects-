import Link from "next/link";

export default function ContinuousAuthPage() {
  return (
    <div className="page">
      <section className="hero">
        <div className="hero-grid">
          <div>
            <span className="badge">Transmission Modes</span>
            <h1>Continuous authentication + critical action events.</h1>
            <p>
              Stream telemetry every N seconds, trigger payloads on high-risk
              actions, or run both for full session coverage. Transmission is
              deterministic, configurable, and privacy gated.
            </p>
            <div className="hero-actions">
              <Link className="btn primary" href="/sdk-data/demo">
                Watch Live Payloads
              </Link>
              <Link className="btn ghost" href="/sdk-data/features">
                Feature Matrix
              </Link>
            </div>
          </div>
          <div className="signal-stack">
            <div className="signal-card">
              <strong>Continuous auth</strong>
              <span>Auto-send every N seconds</span>
            </div>
            <div className="signal-card">
              <strong>Single event</strong>
              <span>Transmit on login, signup, transfer</span>
            </div>
            <div className="signal-card">
              <strong>Hybrid</strong>
              <span>Timer + critical actions together</span>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill">Mode Matrix</span>
            <h2>Pick the right delivery strategy per page.</h2>
          </div>
        </div>
        <div className="card-grid">
          <div className="card">
            <span className="tag">Continuous</span>
            <h3>Auto-send cadence</h3>
            <p>
              Streams behavioral data during active sessions and increments
              session pulse on every interval.
            </p>
          </div>
          <div className="card">
            <span className="tag">Single Event</span>
            <h3>Critical action payloads</h3>
            <p>
              Holds telemetry until a configured action fires, then transmits a
              full snapshot.
            </p>
          </div>
          <div className="card">
            <span className="tag">Hybrid</span>
            <h3>Maximum coverage</h3>
            <p>
              Continuous auth runs in the background while actions send immediate
              event payloads.
            </p>
          </div>
        </div>
      </section>

      <section className="section section-split">
        <div>
          <h2>Configuration blueprint.</h2>
          <p>
            Configure transmission, critical actions, and route-level suppression
            with optional arrays for data collection and continuous auth.
          </p>
        </div>
        <pre className="code-block">{`initialize({
  apiBaseUrl: "https://kp-bio-demo.kreesalis.com",
  orgCode: "11111111-1111-1111-1111-111111111111",
  workspaceCode: "22222222-2222-2222-2222-222222222222",
  collectionDisabledRoutes: ["/login/*", "/settings/security"],
  transmission: {
    enabled: true,
    autoSend: true,
    sendIntervalMs: 10000,
    criticalActions: [
      { name: "login_attempt", selector: "#loginBtn", event: "click" }
    ],
    pageConfigs: [
      {
        urlPattern: "/login",
        overrides: { autoSend: false }
      }
    ],
    continuousAuthDisabledRoutes: ["/signup", "/password-reset"]
  }
});`}</pre>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill">Session Flow</span>
            <h2>How pulses progress in real time.</h2>
          </div>
        </div>
        <div className="timeline">
          <div className="timeline-item">
            <strong>Pulse 0</strong>
            <span>Session starts, buffers warm, no transmissions yet.</span>
          </div>
          <div className="timeline-item">
            <strong>Pulse 1</strong>
            <span>First continuous auth interval or critical action event.</span>
          </div>
          <div className="timeline-item">
            <strong>Pulse 2+</strong>
            <span>Subsequent intervals or actions, ordered deterministically.</span>
          </div>
        </div>
      </section>

      <section className="section notice">
        <h2>See it in action.</h2>
        <p>
          Use the live console to toggle critical actions, watch payloads stream,
          and verify session pulses increment on every send.
        </p>
        <div className="hero-actions">
          <Link className="btn primary" href="/sdk-data/demo">
            Open Live Console
          </Link>
          <Link className="btn ghost" href="/sdk-data/session-identity">
            Identity Model
          </Link>
        </div>
      </section>
    </div>
  );
}
