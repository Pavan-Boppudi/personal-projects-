"use client";

import { useEffect, useMemo, useState } from "react";
import kbio from "@kbio/web-sdk";

type StreamEvent =
  | { type: "payload"; at: string; payload: unknown }
  | { type: "assessment"; at: string; assessment: unknown };

export default function Dashboard() {
  const [initialized, setInitialized] = useState(false);
  const [consent, setConsent] = useState<"unknown" | "granted" | "denied">("unknown");
  const [diagnostics, setDiagnostics] = useState<any>(null);
  const [streamEvents, setStreamEvents] = useState<StreamEvent[]>([]);
  const [sdkEvents, setSdkEvents] = useState<any[]>([]);
  const [lastFlush, setLastFlush] = useState<{ sent: number; failed: number } | null>(null);
  const [lastAssessment, setLastAssessment] = useState<any>(null);

  const config = useMemo(
    () => ({
      app_id: process.env.NEXT_PUBLIC_KBIO_APP_ID ?? "app_demo",
      api_key: process.env.NEXT_PUBLIC_KBIO_API_KEY ?? "sk_test_demo",
      endpoint: process.env.NEXT_PUBLIC_KBIO_ENDPOINT ?? "http://localhost:3000/api/kbio/telemetry",
      critical_actions: [{ name: "login", selector: "[data-testid='btn-critical-login']", event: "click" as const }],
      privacy: { consent_mode: "required" as const, collection_tier: "standard" as const, respect_privacy_signals: true },
      transport: { mode: "manual" as const, retry: { max_attempts: 0 } },
      diagnostics: { enabled: true, debug: true }
    }),
    []
  );

  useEffect(() => {
    kbio.init(config);
    setInitialized(true);
    setConsent(kbio.getConsent().state);
    setDiagnostics(kbio.getDiagnostics());

    const unsub1 = kbio.on("payload_queued", (p) => setSdkEvents((e) => [{ type: "payload_queued", p }, ...e].slice(0, 50)));
    const unsub2 = kbio.on("payload_sent", (p) => setSdkEvents((e) => [{ type: "payload_sent", p }, ...e].slice(0, 50)));
    const unsub3 = kbio.on("payload_failed", (p) => setSdkEvents((e) => [{ type: "payload_failed", p }, ...e].slice(0, 50)));
    const unsub4 = kbio.on("consent_changed", (p) => {
      setSdkEvents((e) => [{ type: "consent_changed", p }, ...e].slice(0, 50));
      setConsent((p as any)?.state ?? "unknown");
    });
    const unsub5 = kbio.on("assessment_received", (p) =>
      setSdkEvents((e) => [{ type: "assessment_received", p }, ...e].slice(0, 50))
    );

    const timer = setInterval(() => setDiagnostics(kbio.getDiagnostics()), 1000);

    return () => {
      clearInterval(timer);
      unsub1();
      unsub2();
      unsub3();
      unsub4();
      unsub5();
      kbio.destroy();
    };
  }, [config]);

  useEffect(() => {
    const streamUrl = process.env.NEXT_PUBLIC_KBIO_STREAM ?? "/api/kbio/stream";
    const es = new EventSource(streamUrl);
    es.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(ev.data) as StreamEvent;
        setStreamEvents((s) => [parsed, ...s].slice(0, 50));
      } catch {
        // ignore
      }
    };
    es.onerror = () => {
      // ignore (dev reloads)
    };
    return () => es.close();
  }, []);

  async function grant() {
    kbio.setConsent({ fraudPrevention: true }, "sample-ui");
    setConsent(kbio.getConsent().state);
  }

  async function deny() {
    kbio.setConsent({ fraudPrevention: false }, "sample-ui");
    setConsent(kbio.getConsent().state);
  }

  async function flush() {
    const res = await kbio.flush({ timeoutMs: 4000 });
    setLastFlush(res);
    setDiagnostics(kbio.getDiagnostics());
  }

  async function assess() {
    const a = await kbio.getAssessment({ forceFlush: true, action: { name: "login" }, timeoutMs: 4000, cacheTtlMs: 0 });
    setLastAssessment(a);
    setDiagnostics(kbio.getDiagnostics());
  }

  async function optOut() {
    await kbio.optOut("sample-ui");
    setConsent(kbio.getConsent().state);
    setDiagnostics(kbio.getDiagnostics());
  }

  async function reset() {
    await kbio.reset();
    setConsent(kbio.getConsent().state);
    setDiagnostics(kbio.getDiagnostics());
  }

  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>
      <div>
        <h1 style={{ marginTop: 0 }}>kbio SDK Playground</h1>
        <p style={{ marginTop: 8 }}>
          SDK status:{" "}
          <strong data-testid="sdk-status">{initialized ? "initialized" : "not initialized"}</strong> • Consent:{" "}
          <strong data-testid="consent-state">{consent}</strong>
        </p>
        <p style={{ marginTop: 8 }}>
          Endpoint: <code data-testid="endpoint">{config.endpoint}</code>
          <br />
          Assessment: <code data-testid="assessment-endpoint">/v1/assessments</code>
          <br />
          Stream: <code data-testid="stream-url">{process.env.NEXT_PUBLIC_KBIO_STREAM ?? "/api/kbio/stream"}</code>
          <br />
          Last flush: <code data-testid="last-flush">{lastFlush ? JSON.stringify(lastFlush) : "null"}</code>
          <br />
          Last assessment: <code data-testid="last-assessment">{lastAssessment ? JSON.stringify(lastAssessment) : "null"}</code>
        </p>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
          <button data-testid="btn-grant" onClick={grant}>
            Grant consent
          </button>
          <button data-testid="btn-deny" onClick={deny}>
            Deny consent
          </button>
          <button data-testid="btn-flush" onClick={flush}>
            Flush
          </button>
          <button data-testid="btn-assess" onClick={assess}>
            Get assessment
          </button>
          <button data-testid="btn-reset" onClick={reset}>
            Reset
          </button>
          <button data-testid="btn-optout" onClick={optOut}>
            Opt out
          </button>
          <button data-testid="btn-critical-login">Critical action: login</button>
        </div>

        <h2>Inputs</h2>
        <p style={{ marginTop: 8 }}>
          Type and move your mouse around. The SDK should collect only behavioral timings/gestures (no keystroke content, no DOM text, no raw coords).
        </p>
        <div style={{ display: "grid", gap: 8, maxWidth: 520 }}>
          <input data-testid="input-normal" placeholder="Normal input (no text is collected)" />
          <input data-testid="input-redacted" className="kbio-redact" placeholder="Redacted input (collector suppression)" />
          <input data-testid="input-password" type="password" placeholder="Password input (collector suppression)" />
        </div>

        <h2>SDK events</h2>
        <pre data-testid="sdk-events" style={preStyle}>
          {JSON.stringify(sdkEvents, null, 2)}
        </pre>
      </div>

      <div>
        <h2>Server stream (SSE)</h2>
        <p style={{ marginTop: 8 }}>Shows payloads received by the sample backend in real time.</p>
        <pre data-testid="server-stream" style={preStyle}>
          {JSON.stringify(streamEvents, null, 2)}
        </pre>

        <h2>Diagnostics</h2>
        <pre data-testid="diagnostics" style={preStyle}>
          {JSON.stringify(diagnostics, null, 2)}
        </pre>
      </div>
    </div>
  );
}

const preStyle: React.CSSProperties = {
  background: "#0b1020",
  color: "#e8eefc",
  padding: 12,
  borderRadius: 8,
  overflow: "auto",
  maxHeight: 520,
  fontSize: 12,
  lineHeight: 1.35
};
