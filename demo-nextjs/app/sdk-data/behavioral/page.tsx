import Link from "next/link";

export default function BehavioralPage() {
  return (
    <div className="page">
      <section className="hero">
        <div className="hero-grid">
          <div>
            <span className="badge">Behavioral Biometrics</span>
            <h1>Keyboard and pointer dynamics without content.</h1>
            <p>
              Behavioral collectors capture biomechanical timing and motion
              features in compact tuples. No typed characters, no DOM values.
            </p>
            <div className="hero-actions">
              <Link className="btn primary" href="/sdk-data/demo">
                Watch Live Behavior
              </Link>
              <Link className="btn ghost" href="/sdk-data/features">
                Feature Matrix
              </Link>
            </div>
          </div>
          <div className="signal-stack">
            <div className="signal-card">
              <strong>Keystroke tuples</strong>
              <span>Timing, zone, pressure, modifiers</span>
            </div>
            <div className="signal-card">
              <strong>Gesture tuples</strong>
              <span>Velocity, jerk, curvature, overshoot</span>
            </div>
            <div className="signal-card">
              <strong>Suppression rules</strong>
              <span>Password fields and redacted routes blocked</span>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill">Keyboard</span>
            <h2>9-field keystroke tuples.</h2>
          </div>
        </div>
        <div className="section-split">
          <div className="card">
            <h3>What is captured</h3>
            <p>
              Zone id, coarse key class, origin timestamp, keydown/keyup timing,
              pressure (touch), source, and flags.
            </p>
          </div>
          <pre className="code-block">{`// [zoneId, type, keyClass, tsOrigin, tsKeydown, tsKeyup, pressure, source, flags]
[4, "ALPHA", "ALPHA", 1738367709000, 1234.12, 1235.01, 0.5, "STD", 8]`}</pre>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill">Pointer Gestures</span>
            <h2>Compressed motion physics.</h2>
          </div>
        </div>
        <div className="section-split">
          <div className="card">
            <h3>Gesture tuple</h3>
            <p>
              Duration, path length, velocity, acceleration, curvature, tremor,
              and click type, without any coordinates.
            </p>
          </div>
          <pre className="code-block">{`// [origin_ts, duration, path, displacement, avg_v, peak_v, peak_a, jerk, curvature, tremor, overshoot, click]
[1738360000123, 412, 512.0, 420.5, 1.24, 2.11, 0.18, 0.03, 1.22, 0.13, 0.01, 1]`}</pre>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill">Suppression</span>
            <h2>Privacy gates are enforced at capture time.</h2>
          </div>
        </div>
        <div className="card-grid">
          <div className="card">
            <h3>Redacted routes</h3>
            <p>
              Configure route patterns to fully suppress keyboard and mouse
              capture on sensitive pages.
            </p>
          </div>
          <div className="card">
            <h3>Password fields</h3>
            <p>
              Keyboard collection is blocked for password and redacted inputs.
            </p>
          </div>
          <div className="card">
            <h3>Consent gating</h3>
            <p>
              Collection respects privacy tiers and consent state before buffering.
            </p>
          </div>
        </div>
      </section>

      <section className="section notice">
        <h2>Test it live.</h2>
        <p>
          Type in the live console to watch keystroke and gesture tuples stream
          into the payload viewer.
        </p>
        <div className="hero-actions">
          <Link className="btn primary" href="/sdk-data/demo">
            Open Live Console
          </Link>
          <Link className="btn ghost" href="/sdk-data/continuous-auth">
            Transmission Modes
          </Link>
        </div>
      </section>
    </div>
  );
}
