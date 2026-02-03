import Link from "next/link";

export default function NetworkLocationPage() {
  return (
    <div className="page">
      <section className="hero">
        <div className="hero-grid">
          <div>
            <span className="badge">Network + Location</span>
            <h1>Context that explains behavior.</h1>
            <p>
              Network telemetry captures connection hints and latency while
              location signals are collected only with explicit permission and
              enriched by the backend.
            </p>
            <div className="hero-actions">
              <Link className="btn primary" href="/sdk-data/demo">
                Open Live Console
              </Link>
              <Link className="btn ghost" href="/sdk-data/features">
                Feature Matrix
              </Link>
            </div>
          </div>
          <div className="signal-stack">
            <div className="signal-card">
              <strong>Network hints</strong>
              <span>RTT, effective type, save-data</span>
            </div>
            <div className="signal-card">
              <strong>Endpoint RTT</strong>
              <span>Latency to your backend</span>
            </div>
            <div className="signal-card">
              <strong>Location alpha</strong>
              <span>Permissioned geo + IP enrichment</span>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill">Network Telemetry</span>
            <h2>Lightweight network signals.</h2>
          </div>
        </div>
        <div className="card-grid">
          <div className="card">
            <h3>Connection API</h3>
            <p>
              Effective connection type, RTT hints, downlink, and save-data when
              exposed by the browser.
            </p>
          </div>
          <div className="card">
            <h3>Resource timing summary</h3>
            <p>
              Aggregated DNS, connect, and TTFB timing without URLs or paths.
            </p>
          </div>
          <div className="card">
            <h3>WebRTC availability</h3>
            <p>
              Boolean only. No ICE candidates or private IPs collected on the
              client.
            </p>
          </div>
        </div>
      </section>

      <section className="section section-split">
        <div>
          <h2>Location flow.</h2>
          <p>
            Location is captured only after user consent. The backend enriches
            with IP-based geo and ASN data without third-party calls on the
            client.
          </p>
        </div>
        <pre className="code-block">{`locationTelemetry: {
  enabled: true,
  promptOnInit: false,
  endpointPath: "/location-alpha"
}

sdk.requestLocationAccess(); // prompts user`}</pre>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill">Payload Sample</span>
            <h2>Network + location snapshot.</h2>
          </div>
        </div>
        <pre className="code-block">{`{
  "telemetry": {
    "network": {
      "signals": {
        "connection": { "effective_type": "4g", "rtt_ms": 60 },
        "endpoint_rtt_ms": 128
      }
    },
    "location": {
      "signals": {
        "consent": "granted",
        "location_geo": { "lat": 37.77, "lon": -122.41 }
      }
    }
  }
}`}</pre>
      </section>

      <section className="section notice">
        <h2>Request permission and watch the payload.</h2>
        <p>
          In the live console, trigger location permission and review the
          location_alpha payload alongside network telemetry.
        </p>
        <div className="hero-actions">
          <Link className="btn primary" href="/sdk-data/demo">
            Open Live Console
          </Link>
          <Link className="btn ghost" href="/sdk-data/device-fingerprint">
            Device Telemetry
          </Link>
        </div>
      </section>
    </div>
  );
}
