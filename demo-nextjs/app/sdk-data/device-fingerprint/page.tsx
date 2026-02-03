import Link from "next/link";

export default function DeviceFingerprintPage() {
  return (
    <div className="page">
      <section className="hero">
        <div className="hero-grid">
          <div>
            <span className="badge">Device Telemetry</span>
            <h1>Deterministic device signals, privacy-first.</h1>
            <p>
              The device collector captures screen geometry, navigator context,
              storage hints, graphics capabilities, and render probes without
              exposing sensitive content.
            </p>
            <div className="hero-actions">
              <Link className="btn primary" href="/sdk-data/demo">
                View Live Device Payload
              </Link>
              <Link className="btn ghost" href="/sdk-data/features">
                Feature Matrix
              </Link>
            </div>
          </div>
          <div className="signal-stack">
            <div className="signal-card">
              <strong>Screen + viewport</strong>
              <span>Resolution, pixel ratio, color depth</span>
            </div>
            <div className="signal-card">
              <strong>Graphics probes</strong>
              <span>Canvas, WebGL, GPU vendor, limits</span>
            </div>
            <div className="signal-card">
              <strong>Storage + hardware</strong>
              <span>Memory, cores, quotas, UA-CH</span>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill">Signal Groups</span>
            <h2>Structured, tiered device telemetry.</h2>
          </div>
        </div>
        <div className="card-grid">
          <div className="card">
            <h3>Screen + viewport</h3>
            <p>
              Width, height, available size, pixel ratio, and viewport geometry
              for layout fingerprinting.
            </p>
          </div>
          <div className="card">
            <h3>Navigator + platform</h3>
            <p>
              Language, platform, hardware concurrency, device memory, and
              timezone context.
            </p>
          </div>
          <div className="card">
            <h3>Graphics capabilities</h3>
            <p>
              Canvas and WebGL availability, renderer strings, and GPU limits.
            </p>
          </div>
          <div className="card">
            <h3>Storage + performance</h3>
            <p>
              Quota estimates, IndexedDB availability, memory and perf hints.
            </p>
          </div>
          <div className="card">
            <h3>Battery context</h3>
            <p>
              Detects battery presence, charging state, and percentage when
              available.
            </p>
          </div>
          <div className="card">
            <h3>Permissioned peripherals</h3>
            <p>
              Optional USB, HID, Bluetooth counts with explicit permission.
            </p>
          </div>
        </div>
      </section>

      <section className="section section-split">
        <div>
          <h2>Capture modes tuned for scale.</h2>
          <p>
            Raw pixel arrays are downsampled and quantized. Use hotspot sampling
            or hashes to control payload size.
          </p>
          <div className="hero-actions">
            <Link className="btn ghost" href="/sdk-data/demo">
              Inspect Raw Payload
            </Link>
          </div>
        </div>
        <pre className="code-block">{`deviceTelemetry: {
  enabled: true,
  captureMode: "raw",
  rawPixelMode: "hotspots",
  includeUserAgentData: true,
  includeNetworkInfo: true,
  includePerformanceMemory: true,
  maxPayloadBytes: 120000
}`}</pre>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill">Payload Sample</span>
            <h2>Device alpha snapshot.</h2>
          </div>
        </div>
        <pre className="code-block">{`{
  "device_client_id": "dev_...",
  "fingerprint_id": "fp_dev_...",
  "device_alpha_payload": {
    "telemetry": {
      "device": {
        "signals": {
          "screen": { "width": 1920, "height": 1080 },
          "navigator": { "hardware_concurrency": 8 },
          "capabilities": { "graphics": { "webgl": true } }
        }
      }
    }
  }
}`}</pre>
      </section>

      <section className="section notice">
        <h2>Want to verify device telemetry live?</h2>
        <p>
          The live console surfaces the full device payload, including capture
          mode, probe timings, and suppression counters.
        </p>
        <div className="hero-actions">
          <Link className="btn primary" href="/sdk-data/demo">
            Open Live Console
          </Link>
          <Link className="btn ghost" href="/sdk-data/network-location">
            Network + Location
          </Link>
        </div>
      </section>
    </div>
  );
}
