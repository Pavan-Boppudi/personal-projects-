import Link from "next/link";

import {
  DEVICE_NETWORK_RULES,
  KEYBOARD_RULES,
  MOUSE_RULES,
  TRUST_RULES,
  type RuleDetail
} from "../../data/bot-detection-rules";
import {
  DETECTION_VECTOR_SECTIONS,
  SIGNAL_SECTIONS,
  type VectorSection
} from "../../data/signal-catalog";

type RuleSection = {
  id: string;
  title: string;
  description: string;
  rules: RuleDetail[];
};

const RULE_SECTIONS: RuleSection[] = [
  {
    id: "keyboard",
    title: "Keyboard detection rules",
    description:
      "Rules for cadence, timing integrity, corrections, and automation signatures.",
    rules: KEYBOARD_RULES
  },
  {
    id: "mouse",
    title: "Mouse + gesture detection rules",
    description:
      "Rules for motion smoothness, geometry realism, cadence, and scripted behavior.",
    rules: MOUSE_RULES
  },
  {
    id: "device_network",
    title: "Device + network detection rules",
    description:
      "Rules for environment integrity, latency anomalies, and fingerprint reuse.",
    rules: DEVICE_NETWORK_RULES
  },
  {
    id: "trust",
    title: "Historical trust rules",
    description:
      "Rules that reward known devices, stable networks, and consistent geography.",
    rules: TRUST_RULES
  }
];

const VECTOR_BY_ID = Object.fromEntries(
  DETECTION_VECTOR_SECTIONS.map((section) => [section.id, section])
) as Record<string, VectorSection>;

export default function FeaturesPage() {
  return (
    <div className="page features-page">
      <section className="hero feature-hero">
        <div className="hero-grid">
          <div>
            <span className="badge">Feature Matrix</span>
            <h1>Every signal, one unified payload.</h1>
            <p>
              KBio SignalOS fuses device telemetry, behavioral biometrics, network
              context, and identity controls into a single, deterministic schema
              designed for continuous authentication and fraud defense.
            </p>
            <div className="hero-metrics">
              <div className="metric">
                <strong>5</strong>
                <span>Signal layers</span>
              </div>
              <div className="metric">
                <strong>4</strong>
                <span>Rule families</span>
              </div>
              <div className="metric">
                <strong>1</strong>
                <span>Unified payload</span>
              </div>
            </div>
            <div className="hero-actions">
              <Link className="btn primary" href="/sdk-data/features">
                Feature Matrix
              </Link>
              <Link className="btn ghost" href="/sdk-data/session-identity">
                Identity Model
              </Link>
              <Link className="btn ghost" href="/sdk-data/continuous-auth">
                Transmission Modes
              </Link>
            </div>
          </div>
          <div className="signal-stack">
            <div className="signal-card">
              <strong>Multi-layer device signals</strong>
              <span>Screen, GPU, storage, battery, UA-CH, WebGL</span>
            </div>
            <div className="signal-card">
              <strong>Behavioral biometrics</strong>
              <span>Keystroke + pointer dynamics, zero content capture</span>
            </div>
            <div className="signal-card">
              <strong>Transmission control</strong>
              <span>Continuous auth, critical action events, hybrid mode</span>
            </div>
          </div>
        </div>
      </section>

      <nav className="feature-nav">
        <a href="#core-modules">Core Modules</a>
        <a href="#payload-shape">Payload Shape</a>
        <a href="#privacy">Privacy Guardrails</a>
        <a href="#signals">Signal Atlas</a>
        <a href="#rules">Detection Rules</a>
      </nav>

      <section className="section" id="core-modules">
        <div className="section-head">
          <div>
            <span className="pill">Core Modules</span>
            <h2>Signal layers that stack cleanly.</h2>
          </div>
        </div>
        <div className="card-grid">
          <div className="card">
            <span className="tag">Device</span>
            <h3>Device fingerprint</h3>
            <p>
              Deterministic render probes, hardware hints, storage, memory, and
              capability matrices.
            </p>
          </div>
          <div className="card">
            <span className="tag">Behavioral</span>
            <h3>Keyboard + pointer biometrics</h3>
            <p>
              Compact tuples for timing, velocity, and biomechanics without
              content leakage.
            </p>
          </div>
          <div className="card">
            <span className="tag">Network</span>
            <h3>Network context</h3>
            <p>
              Connection hints, RTT, and resource timing summaries to interpret
              behavioral latency.
            </p>
          </div>
          <div className="card">
            <span className="tag">Location</span>
            <h3>Permissioned location</h3>
            <p>
              User-consented geolocation combined with backend IP enrichment.
            </p>
          </div>
          <div className="card">
            <span className="tag">Identity</span>
            <h3>Session spine</h3>
            <p>
              Stable device id, per-tab session id, and monotonic pulse ordering.
            </p>
          </div>
          <div className="card">
            <span className="tag">Privacy</span>
            <h3>Consent + redaction</h3>
            <p>
              Tiered collection, route suppression, and strict blocking of
              sensitive inputs.
            </p>
          </div>
        </div>
      </section>

      <section className="section section-split" id="payload-shape">
        <div>
          <h2>Canonical payload shape.</h2>
          <p>
            Every module streams into the same payload envelope so downstream
            systems can correlate signals deterministically.
          </p>
          <div className="hero-actions">
            <Link className="btn ghost" href="/sdk-data/session-identity">
              Identity Model
            </Link>
            <Link className="btn ghost" href="/sdk-data/device-fingerprint">
              Device Signals
            </Link>
          </div>
        </div>
        <pre className="code-block">{`{
  "schema_version": "kbio.telemetry.v1",
  "mode": "continuous",
  "identity": {
    "device_id": "dev_...",
    "session_id": "sess_...",
    "session_pulse": 4
  },
  "telemetry": {
    "device": { "fingerprint_id": "fp_dev_..." },
    "keyboard": { "batch_id": "kb_k_..." },
    "mouse": { "batch_id": "kb_m_..." },
    "network": { "fingerprint_id": "fp_net_..." }
  }
}`}</pre>
      </section>

      <section className="section" id="privacy">
        <div className="section-head">
          <div>
            <span className="pill">Compliance</span>
            <h2>Built-in privacy guardrails.</h2>
          </div>
        </div>
        <div className="card-grid">
          <div className="card">
            <h3>No content capture</h3>
            <p>
              Keystroke text, DOM values, and raw screen content are never
              transmitted.
            </p>
          </div>
          <div className="card">
            <h3>Consent-first</h3>
            <p>
              Collection tiers and consent gates prevent unwanted telemetry on
              protected routes.
            </p>
          </div>
          <div className="card">
            <h3>Bounded payloads</h3>
            <p>
              Signal collection is budgeted for time and bytes with safeguards
              against overflow.
            </p>
          </div>
        </div>
      </section>

      <section className="section" id="signals">
        <div className="section-head">
          <div>
            <span className="pill">Detection Reference</span>
            <h2>Every signal explained in detail.</h2>
            <p>
              Expand a section to see each field, its stability, and why it
              matters to detection and trust scoring.
            </p>
          </div>
          <div className="hero-actions">
            <Link className="btn ghost" href="/bot-detection">
              Open Rule Library
            </Link>
          </div>
        </div>
        <div className="details-list">
          {SIGNAL_SECTIONS.map((section, index) => (
            <details key={section.id} className="atlas-panel" open={index === 0}>
              <summary>{section.title}</summary>
              <p className="detail-lede">{section.description}</p>
              {section.groups.map((group) => (
                <div key={group.title} className="signal-group">
                  <h4>{group.title}</h4>
                  {group.description ? <p className="signal-group-note">{group.description}</p> : null}
                  <div className="signal-table">
                    {group.items.map((item) => (
                      <div key={item.name} className="signal-row">
                        <div className="signal-cell">
                          <span className="signal-key">{item.name}</span>
                          {item.stability ? (
                            <span
                              className="signal-stability"
                              data-stability={item.stability}
                            >
                              {item.stability}
                            </span>
                          ) : null}
                        </div>
                        <div className="signal-cell">
                          <p>{item.description}</p>
                        </div>
                        <div className="signal-cell">
                          <p className="signal-note">{item.why || "-"}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </details>
          ))}
        </div>
      </section>

      <section className="section" id="rules">
        <div className="section-head">
          <div>
            <span className="pill">Detection Rules</span>
            <h2>Every rule and vector used for scoring.</h2>
            <p>
              Vectors are derived features. Rules are explainable checks that set
              flags for auditability.
            </p>
          </div>
        </div>
        <div className="details-list">
          {RULE_SECTIONS.map((section, index) => {
            const vectors = VECTOR_BY_ID[section.id];
            return (
              <details key={section.id} className="atlas-panel rule-panel" open={index === 0}>
                <summary>{section.title}</summary>
                <p className="detail-lede">{section.description}</p>
                {vectors ? (
                  <div className="signal-group">
                    <h4>{vectors.title}</h4>
                    <p>{vectors.description}</p>
                    <div className="signal-table">
                      {vectors.items.map((item) => (
                        <div key={item.name} className="signal-row">
                          <div className="signal-cell">
                            <span className="signal-key">{item.name}</span>
                          </div>
                          <div className="signal-cell">
                            <p>{item.description}</p>
                          </div>
                          <div className="signal-cell">
                            <p className="signal-note">{item.signals}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
                <div className="card-grid rule-grid">
                  {section.rules.map((rule) => (
                    <div key={rule.id} className="card">
                      <span className="tag">{rule.id}</span>
                      <h3>{rule.name}</h3>
                      <p>{rule.detail}</p>
                    </div>
                  ))}
                </div>
              </details>
            );
          })}
        </div>
      </section>

      <section className="section notice">
        <h2>Want the full signal story?</h2>
        <p>
          Jump into the live console to watch payloads stream in real time or
          open the continuous authentication mode overview.
        </p>
        <div className="hero-actions">
          <Link className="btn ghost" href="/sdk-data/continuous-auth">
            Explore Modes
          </Link>
        </div>
      </section>
    </div>
  );
}
