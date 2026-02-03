import Link from "next/link";

const SDK_PAGES = [
  { href: "/sdk-data/demo", label: "Live SDK Console", desc: "Inspect real payloads and buffers." },
  { href: "/sdk-data/lab", label: "Signal Lab", desc: "Live keyboard + pointer traces." },
  { href: "/sdk-data/behavioral", label: "Behavioral Biometrics", desc: "Keyboard + pointer dynamics overview." },
  { href: "/sdk-data/device-fingerprint", label: "Device Fingerprint", desc: "Hardware + render probes." },
  { href: "/sdk-data/network-location", label: "Network + Location", desc: "Latency, connection, and geo context." },
  { href: "/sdk-data/session-identity", label: "Session Identity", desc: "Identity model and session graph." },
  { href: "/sdk-data/continuous-auth", label: "Transmission Modes", desc: "Continuous auth and action-trigger flows." },
  { href: "/sdk-data/features", label: "Feature Matrix", desc: "SDK capability coverage." },
  { href: "/sdk-data/login", label: "Login Scenario", desc: "Single-event capture." },
  { href: "/sdk-data/signup", label: "Signup Scenario", desc: "Onboarding capture." },
  { href: "/sdk-data/dashboard", label: "Dashboard Scenario", desc: "Continuous auth pulses." },
  { href: "/sdk-data/transfer", label: "Transfer Scenario", desc: "Hybrid auth + action triggers." }
];

export default function SdkDataPage() {
  return (
    <div className="page">
      <section className="hero">
        <div className="hero-grid">
          <div>
            <span className="badge">SDK Data Extraction</span>
            <h1>Every KBio signal in one workspace.</h1>
            <p>
              All SDK dashboards, live labs, and scenario pages now live under a single
              extraction hub. Use this space to validate payload integrity and confirm
              telemetry completeness.
            </p>
            <div className="hero-actions">
              <Link className="btn primary" href="/sdk-data/demo">
                Open Live Console
              </Link>
              <Link className="btn ghost" href="/bot-detection">
                Bot Detection Rules
              </Link>
            </div>
          </div>
          <div className="signal-stack">
            <div className="signal-card">
              <strong>Keyboard tuples</strong>
              <span>Dwell, flight, flags, and timing integrity.</span>
            </div>
            <div className="signal-card">
              <strong>Mouse gestures</strong>
              <span>Path length, velocity, curvature, and cadence.</span>
            </div>
            <div className="signal-card">
              <strong>Device + network</strong>
              <span>Fingerprint anchors and connection context.</span>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill">SDK Pages</span>
            <h2>Choose a signal workspace.</h2>
          </div>
        </div>
        <div className="card-grid">
          {SDK_PAGES.map((page) => (
            <div key={page.href} className="card">
              <h3>{page.label}</h3>
              <p>{page.desc}</p>
              <Link className="btn ghost" href={page.href}>
                Open
              </Link>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
