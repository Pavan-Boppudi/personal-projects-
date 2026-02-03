import Link from "next/link";

import {
  DEVICE_NETWORK_RULES,
  KEYBOARD_RULES,
  MOUSE_RULES,
  TRUST_RULES
} from "../data/bot-detection-rules";

export default function BotDetectionPage() {
  return (
    <div className="page">
      <section className="hero">
        <div className="hero-grid">
          <div>
            <span className="badge">Bot Detection</span>
            <h1>Explainable device, network, behavioral, and trust scoring.</h1>
            <p>
              Rule-based scoring that flags non-human timing, motion artifacts, environment
              anomalies, and historical trust shifts. Each rule emits a score and a boolean flag
              for auditability.
            </p>
            <div className="hero-actions">
              <Link className="btn primary" href="/sdk-data/demo">
                Open Live Console
              </Link>
              <Link className="btn ghost" href="/deep-ai">
                Deep AI Vectors
              </Link>
            </div>
          </div>
          <div className="signal-stack">
            <div className="signal-card">
              <strong>Keyboard bot score</strong>
              <span>Timing variability, cadence, corrections, and integrity.</span>
            </div>
            <div className="signal-card">
              <strong>Mouse bot score</strong>
              <span>Smoothness, geometry, cadence, and gesture consistency.</span>
            </div>
            <div className="signal-card">
              <strong>Device + network score</strong>
              <span>Fingerprinting, environment integrity, and latency anomalies.</span>
            </div>
            <div className="signal-card">
              <strong>Unified call</strong>
              <span>One API returns all bot checks with rule-level explanations.</span>
            </div>
            <div className="signal-card">
              <strong>Historical trust</strong>
              <span>Known device/IP/geo rules that reduce false positives.</span>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill">Unified API</span>
            <h2>Call once, get every bot check.</h2>
          </div>
        </div>
        <div className="card-grid">
          <div className="card">
            <h3>POST /v1/bot-detection/call</h3>
            <p>Input: session_id + session_pulse scoped by org/workspace.</p>
            <pre className="code-block">{`{
  "session_id": "sess-123",
  "session_pulse": 4,
  "org_id": "11111111-1111-1111-1111-111111111111",
  "workspace_id": "22222222-2222-2222-2222-222222222222"
}`}</pre>
          </div>
          <div className="card">
            <h3>Response</h3>
            <p>Returns keyboard, mouse, and device/network scores with rule flags.</p>
            <pre className="code-block">{`{
  "status": "ok",
  "bot_checks": {
    "keyboard": { "score": 41.2, "rule_flags": { "KBOT-01": { "flag": true } } },
    "mouse": { "score": 18.7, "rule_flags": { "MBOT-04": { "flag": false } } },
    "device_network": { "score": 52.3, "rule_flags": { "BOT-02": { "flag": true } } }
  },
  "summary": { "overall_bot_score": 52.3 }
}`}</pre>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill">Keyboard Rules</span>
            <h2>Keyboard bot rules</h2>
            <p>Detects non-human cadence, mechanical periodicity, and timing integrity issues.</p>
          </div>
        </div>
        <div className="card-grid">
          {KEYBOARD_RULES.map((rule) => (
            <div key={rule.id} className="card">
              <span className="tag">{rule.id}</span>
              <h3>{rule.name}</h3>
              <p>{rule.detail}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill">Mouse + Gesture Rules</span>
            <h2>Mouse + gesture rules</h2>
            <p>Detects overly smooth motion, perfect geometry, and scripted cadence.</p>
          </div>
        </div>
        <div className="card-grid">
          {MOUSE_RULES.map((rule) => (
            <div key={rule.id} className="card">
              <span className="tag">{rule.id}</span>
              <h3>{rule.name}</h3>
              <p>{rule.detail}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill">Device + Network Rules</span>
            <h2>Device + network rules</h2>
            <p>Detects headless environments, spoofed identities, and network anomalies.</p>
          </div>
        </div>
        <div className="card-grid">
          {DEVICE_NETWORK_RULES.map((rule) => (
            <div key={rule.id} className="card">
              <span className="tag">{rule.id}</span>
              <h3>{rule.name}</h3>
              <p>{rule.detail}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill">Historical Trust</span>
            <h2>Historical trust scoring</h2>
            <p>Known device, IP, and location signals that lower risk for trusted users.</p>
          </div>
        </div>
        <div className="card-grid">
          <div className="card">
            <h3>POST /v1/trust/historical</h3>
            <p>Input: session_id + user_id scoped by org/workspace.</p>
            <pre className="code-block">{`{
  "session_id": "sess-123",
  "user_id": 44,
  "org_id": "11111111-1111-1111-1111-111111111111",
  "workspace_id": "22222222-2222-2222-2222-222222222222"
}`}</pre>
          </div>
          <div className="card">
            <h3>Response</h3>
            <p>Returns trust score with rule flags and components.</p>
            <pre className="code-block">{`{
  "status": "ok",
  "trust_score": 78.4,
  "rule_flags": { "TRUST-01": { "flag": true } }
}`}</pre>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill">Trust Rules</span>
            <h2>Historical trust rules</h2>
            <p>Combines known-device/IP checks, geo stability, and login patterns.</p>
          </div>
        </div>
        <div className="card-grid">
          {TRUST_RULES.map((rule) => (
            <div key={rule.id} className="card">
              <span className="tag">{rule.id}</span>
              <h3>{rule.name}</h3>
              <p>{rule.detail}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
