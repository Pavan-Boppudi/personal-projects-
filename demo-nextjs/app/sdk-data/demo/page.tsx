"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { getSdk, KBIO_ENV } from "../../lib/kbio";
import CopyButton from "../../components/CopyButton";

type PayloadEvent = {
  id: string;
  timestamp: string;
  mode?: string;
  action?: string;
  payload: Record<string, unknown>;
};

type IdentitySnapshot = {
  device_id?: string;
  session_id?: string;
  session_pulse?: number;
  user?: { user_id?: number | string; user_uuid?: string; user_handle?: string };
};

type DiagnosticsSnapshot = {
  identity?: { device_id_source?: string };
};

function prettyJson(payload: Record<string, unknown> | null): string {
  if (!payload) return "";
  return JSON.stringify(payload, null, 2);
}

function toNumber(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function percent(value: number, max = 100): number {
  if (!Number.isFinite(value)) return 0;
  if (!Number.isFinite(max) || max <= 0) return 0;
  return clamp((value / max) * 100, 0, 100);
}

function scoreToLevel(score: number): "low" | "medium" | "high" {
  if (!Number.isFinite(score)) return "low";
  if (score <= 39) return "low";
  if (score <= 69) return "medium";
  return "high";
}

function extractTelemetryModule(
  payload: Record<string, unknown> | null,
  key: string
): Record<string, unknown> | null {
  if (!payload) return null;
  const payloadBody = payload.payload as Record<string, unknown> | undefined;
  const telemetry = (payloadBody?.telemetry || payload.telemetry) as
    | Record<string, unknown>
    | undefined;
  if (!telemetry) return null;
  const modulePayload = telemetry[key] as Record<string, unknown> | undefined;
  return modulePayload || null;
}

function JsonPanel({
  title,
  payload,
  className
}: {
  title: string;
  payload: Record<string, unknown> | null;
  className?: string;
}) {
  const text = useMemo(() => prettyJson(payload), [payload]);

  return (
    <div className={`json-wrap json-has-head ${className || ""}`.trim()}>
      <div className="json-head">
        <span>{title}</span>
        <div className="json-actions">
          {payload ? <CopyButton text={text} /> : null}
        </div>
      </div>
      <pre className="json-block">
        {payload ? text : `${title} will appear once data is captured.`}
      </pre>
    </div>
  );
}

export default function DemoPage() {
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<"initializing" | "ready" | "error">("initializing");
  const [identity, setIdentity] = useState<IdentitySnapshot | null>(null);
  const [diagnostics, setDiagnostics] = useState<DiagnosticsSnapshot | null>(null);
  const [latestPayload, setLatestPayload] = useState<Record<string, unknown> | null>(null);
  const [recentPayloads, setRecentPayloads] = useState<PayloadEvent[]>([]);
  const [devicePayload, setDevicePayload] = useState<Record<string, unknown> | null>(null);
  const [locationPayload, setLocationPayload] = useState<Record<string, unknown> | null>(null);
  const [networkPayload, setNetworkPayload] = useState<Record<string, unknown> | null>(null);
  const [keyboardPayload, setKeyboardPayload] = useState<Record<string, unknown> | null>(null);
  const [mousePayload, setMousePayload] = useState<Record<string, unknown> | null>(null);
  const [lastEventAt, setLastEventAt] = useState<string | null>(null);
  const [userId, setUserId] = useState<number | null>(null);
  const [userUuid, setUserUuid] = useState<string | null>(null);
  const [decisionStatus, setDecisionStatus] = useState<"idle" | "loading" | "success" | "error">(
    "idle"
  );
  const [decisionMessage, setDecisionMessage] = useState<string>("");
  const [decisionLatencyMs, setDecisionLatencyMs] = useState<number | null>(null);
  const [decisionRequest, setDecisionRequest] = useState<Record<string, unknown> | null>(null);
  const [decisionPayload, setDecisionPayload] = useState<Record<string, unknown> | null>(null);
  const autoDecisionRef = useRef(false);
  const derivedDevicePayload = useMemo(
    () => devicePayload ?? extractTelemetryModule(latestPayload, "device"),
    [devicePayload, latestPayload]
  );
  const derivedNetworkPayload = useMemo(
    () => networkPayload ?? extractTelemetryModule(latestPayload, "network"),
    [networkPayload, latestPayload]
  );
  const derivedLocationPayload = useMemo(
    () => locationPayload ?? extractTelemetryModule(latestPayload, "location"),
    [locationPayload, latestPayload]
  );
  const derivedKeyboardPayload = useMemo(
    () => keyboardPayload ?? extractTelemetryModule(latestPayload, "keyboard"),
    [keyboardPayload, latestPayload]
  );
  const derivedMousePayload = useMemo(
    () => mousePayload ?? extractTelemetryModule(latestPayload, "mouse"),
    [mousePayload, latestPayload]
  );
  const latestTelemetry = useMemo(() => {
    if (!latestPayload) return null;
    const payloadBody = latestPayload.payload as Record<string, unknown> | undefined;
    const telemetry = (payloadBody?.telemetry || latestPayload.telemetry) as
      | Record<string, unknown>
      | undefined;
    return telemetry || null;
  }, [latestPayload]);
  const latestTelemetryKeys = useMemo(() => {
    if (!latestTelemetry) return [];
    return Object.keys(latestTelemetry);
  }, [latestTelemetry]);
  const latestPayloadSize = useMemo(() => (latestPayload ? JSON.stringify(latestPayload).length : 0), [latestPayload]);
  const latestMode = latestPayload ? String((latestPayload as Record<string, unknown>).mode ?? "-") : "-";
  const latestAction = latestPayload ? String((latestPayload as Record<string, unknown>).action ?? "-") : "-";

  useEffect(() => {
    let mounted = true;

    const sdk = getSdk();

    sdk.ready
      .then(() => {
        if (!mounted) return;
        setStatus("ready");
        setIdentity(sdk.getIdentity() as IdentitySnapshot);
        setDiagnostics(sdk.getDiagnostics() as DiagnosticsSnapshot);
      })
      .catch(() => {
        if (!mounted) return;
        setStatus("error");
      });

    const unsubscribe = sdk.on((event) => {
      if (!mounted) return;
      setLastEventAt(event.timestamp);

      if (event.type === "telemetry") {
        setLatestPayload(event.payload);
        setRecentPayloads((prev) => {
          const next: PayloadEvent = {
            id: event.id,
            timestamp: event.timestamp,
            mode: String(event.payload.mode || "") || undefined,
            action: String(event.payload.action || "") || undefined,
            payload: event.payload
          };
          return [next, ...prev].slice(0, 6);
        });
      }

      if (event.type === "device") setDevicePayload(event.payload);
      if (event.type === "location") setLocationPayload(event.payload);
      if (event.type === "network") setNetworkPayload(event.payload);
      if (event.type === "keyboard") setKeyboardPayload(event.payload);
      if (event.type === "mouse") setMousePayload(event.payload);
    });

    const poll = window.setInterval(() => {
      if (!mounted) return;
      setIdentity(sdk.getIdentity() as IdentitySnapshot);
      setDiagnostics(sdk.getDiagnostics() as DiagnosticsSnapshot);
    }, 1000);

    return () => {
      mounted = false;
      unsubscribe();
      window.clearInterval(poll);
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const stored = window.localStorage.getItem("kbio_user_id");
    const storedUuid = window.localStorage.getItem("kbio_user_uuid");
    if (storedUuid) setUserUuid(storedUuid);
    if (stored) {
      const parsed = Number(stored);
      if (!Number.isNaN(parsed)) {
        setUserId(parsed);
      }
    }
  }, []);

  const statusLabel = status === "ready" ? "Live" : status === "error" ? "Offline" : "Initializing";

  const decisionSummary = decisionPayload?.kbio_sdk as Record<string, unknown> | undefined;
  const deepAi = decisionSummary?.deep_ai as Record<string, unknown> | undefined;
  const botChecks = decisionSummary?.bot_checks as Record<string, unknown> | undefined;
  const historicalChecks = decisionSummary?.historical_checks as Record<string, unknown> | undefined;
  const aiScores = decisionSummary?.ai_scores as Record<string, unknown> | undefined;
  const vectorStore = decisionSummary?.vector_store as Record<string, unknown> | undefined;
  const decisionEvent = decisionSummary?.event as Record<string, unknown> | undefined;
  const botSummary = (botChecks?.summary as Record<string, unknown> | undefined) || undefined;
  const botDevice = botChecks?.device_network as Record<string, unknown> | undefined;
  const botDeviceComponents = botDevice?.components as Record<string, unknown> | undefined;
  const missingDeviceSignals = Array.isArray(botDeviceComponents?.missing_device_signals)
    ? (botDeviceComponents?.missing_device_signals as Array<Record<string, unknown>>)
    : [];
  const missingNetworkSignals = Array.isArray(botDeviceComponents?.missing_network_signals)
    ? (botDeviceComponents?.missing_network_signals as Array<Record<string, unknown>>)
    : [];
  const historicalComponents = historicalChecks?.components as Record<string, unknown> | undefined;
  const historicalGroupScores =
    (historicalComponents?.group_scores as Record<string, unknown> | undefined) || {};

  const overallScore = toNumber(aiScores?.overall_score_100 ?? botSummary?.overall_bot_score ?? 0);
  const botScore = toNumber(botSummary?.overall_bot_score ?? 0);
  const trustScore = toNumber(historicalChecks?.trust_score ?? 0);
  const anomalyLevel = String(aiScores?.anomaly_level ?? "unknown");
  const behaviorScore = toNumber(
    aiScores?.behavioral_anomaly_score_100 ?? aiScores?.behavioral_ensemble_score ?? 0
  );
  const behaviorAnomalyLevel = String(
    aiScores?.behavioral_anomaly_level ?? scoreToLevel(behaviorScore)
  );
  const aiComponents = aiScores?.components as Record<string, unknown> | undefined;
  const overallConfidence = toNumber(botSummary?.overall_confidence ?? aiComponents?.ensemble_confidence ?? 0);
  const deepSessionsRequired = toNumber(deepAi?.sessions_required ?? 5);
  const deepSessionsSeen = toNumber(deepAi?.sessions_seen ?? decisionSummary?.session_count ?? 0);
  const deepSessionsRemaining = toNumber(
    deepAi?.sessions_remaining ?? Math.max(0, deepSessionsRequired - deepSessionsSeen)
  );
  const deepProgress = percent(deepSessionsSeen, deepSessionsRequired);

  const handleDecision = async () => {
    setDecisionStatus("loading");
    setDecisionMessage("");
    setDecisionLatencyMs(null);

    const liveIdentity = (getSdk().getIdentity() || {}) as IdentitySnapshot;
    const currentUserId = userId ?? Number(window.localStorage.getItem("kbio_user_id") || "");
    const currentUserUuid =
      userUuid ?? window.localStorage.getItem("kbio_user_uuid") ?? undefined;

    if (!liveIdentity.session_id) {
      setDecisionStatus("error");
      setDecisionMessage("No session id yet. Interact with the page to initialize telemetry.");
      return;
    }
    if ((!currentUserId || Number.isNaN(currentUserId)) && !currentUserUuid) {
      setDecisionStatus("error");
      setDecisionMessage("Login or signup first to attach a user identity for deep AI checks.");
      return;
    }

    try {
      const requestBody = {
        session_id: liveIdentity.session_id,
        session_pulse: liveIdentity.session_pulse ?? undefined,
        device_client_id: liveIdentity.device_id ?? undefined,
        user_id: currentUserId && !Number.isNaN(currentUserId) ? currentUserId : undefined,
        user_uuid: currentUserUuid,
        org_code: KBIO_ENV.orgCode,
        workspace_code: KBIO_ENV.workspaceCode
      };
      setDecisionRequest(requestBody);
      const startedAt = performance.now();
      const response = await fetch(`${KBIO_ENV.apiBaseUrl}/v1/sdk/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || "Decision call failed");
      }

      const payload = (await response.json()) as Record<string, unknown>;
      setDecisionLatencyMs(Math.round(performance.now() - startedAt));
      setDecisionPayload(payload);
      setDecisionStatus("success");
      setDecisionMessage("Decision output ready.");
    } catch (error) {
      setDecisionStatus("error");
      setDecisionMessage("Decision call failed. Check backend logs.");
    }
  };

  useEffect(() => {
    if (autoDecisionRef.current) return;
    if (!searchParams || searchParams.get("auto") !== "1") return;
    if (status === "initializing") return;
    autoDecisionRef.current = true;
    window.setTimeout(() => {
      void handleDecision();
    }, 600);
  }, [searchParams, status]);

  return (
    <div className="page">
      <section className="hero">
        <div className="hero-grid">
          <div>
            <span className="badge">Live Console</span>
            <h1>Live telemetry stream and payload inspector.</h1>
            <p>
              This console subscribes to SDK emissions and renders the full
              telemetry payload, plus device, network, location, keyboard, and
              mouse modules as they arrive.
            </p>
            <div className="hero-actions">
              <span className="status-pill" data-state={status}>
                {statusLabel}
              </span>
              <Link className="btn ghost" href="/sdk-data/login">
                Login
              </Link>
              <Link className="btn ghost" href="/sdk-data/signup">
                Signup
              </Link>
              <Link className="btn ghost" href="/sdk-data/features">
                Feature Matrix
              </Link>
            </div>
          </div>
          <div className="signal-stack">
            <div className="signal-card">
              <strong>API base URL</strong>
              <span>{KBIO_ENV.apiBaseUrl}</span>
            </div>
            <div className="signal-card">
              <strong>Org + workspace</strong>
              <span>
                {KBIO_ENV.orgCode} / {KBIO_ENV.workspaceCode}
              </span>
            </div>
            <div className="signal-card">
              <strong>Last event</strong>
              <span>{lastEventAt || "No events yet"}</span>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill">SDK Decision</span>
            <h2>Structured bot + trust + deep AI output.</h2>
          </div>
          <div className="hero-actions">
            <button className="btn primary" type="button" onClick={handleDecision}>
              Run decision
            </button>
          </div>
        </div>
        <div className="decision-grid">
          <div className="panel decision-panel">
            <div className="decision-head">
              <div>
                <h3>Decision snapshot</h3>
                <p>Unified scoring view with live confidence + anomaly readout.</p>
              </div>
              <span className="status-pill" data-state={String(deepAi?.status || "idle")}>
                {String(deepAi?.status || "idle")}
              </span>
            </div>
            <div className="score-grid">
              <div className="score-card score-accent" style={{ ["--value" as string]: `${percent(overallScore)}%` }}>
                <div className="score-ring">
                  <div className="score-center">
                    <strong>{overallScore.toFixed(1)}</strong>
                    <span>/100</span>
                  </div>
                </div>
                <div>
                  <p>Overall score</p>
                  <small>Anomaly: {anomalyLevel}</small>
                </div>
              </div>
              <div className="score-card score-amber" style={{ ["--value" as string]: `${percent(behaviorScore)}%` }}>
                <div className="score-ring">
                  <div className="score-center">
                    <strong>{behaviorScore.toFixed(1)}</strong>
                    <span>/100</span>
                  </div>
                </div>
                <div>
                  <p>Behavior anomaly</p>
                  <small>Level: {behaviorAnomalyLevel}</small>
                </div>
              </div>
              <div className="score-card score-cool" style={{ ["--value" as string]: `${percent(botScore)}%` }}>
                <div className="score-ring">
                  <div className="score-center">
                    <strong>{botScore.toFixed(1)}</strong>
                    <span>/100</span>
                  </div>
                </div>
                <div>
                  <p>Bot score</p>
                  <small>Confidence: {(overallConfidence * 100).toFixed(0)}%</small>
                </div>
              </div>
              <div className="score-card score-lime" style={{ ["--value" as string]: `${percent(trustScore)}%` }}>
                <div className="score-ring">
                  <div className="score-center">
                    <strong>{trustScore.toFixed(1)}</strong>
                    <span>/100</span>
                  </div>
                </div>
                <div>
                  <p>Historical trust</p>
                  <small>Rules triggered: {String(historicalComponents?.rules_triggered ?? 0)}</small>
                </div>
              </div>
              <div className="score-card score-neutral" style={{ ["--value" as string]: `${percent(overallConfidence * 100)}%` }}>
                <div className="score-ring">
                  <div className="score-center">
                    <strong>{(overallConfidence * 100).toFixed(0)}</strong>
                    <span>%</span>
                  </div>
                </div>
                <div>
                  <p>Signal confidence</p>
                  <small>Latency: {decisionLatencyMs ? `${decisionLatencyMs} ms` : "—"}</small>
                </div>
              </div>
            </div>
            <div className="stat-row">
              <div className="stat-card">
                <span>Decision event</span>
                <strong>
                  {decisionEvent?.action ? String(decisionEvent.action) : "—"}{" "}
                  <em>{decisionEvent?.mode ? `(${decisionEvent.mode})` : ""}</em>
                </strong>
              </div>
              <div className="stat-card">
                <span>Session</span>
                <strong>{String(decisionSummary?.session_id || decisionRequest?.session_id || "-")}</strong>
              </div>
              <div className="stat-card">
                <span>User ID</span>
                <strong>
                  {String(
                    decisionSummary?.user_uuid || decisionSummary?.user_id || userUuid || userId || "-"
                  )}
                </strong>
              </div>
              <div className="stat-card">
                <span>Vector store</span>
                <strong>{String(vectorStore?.status || "-")}</strong>
              </div>
            </div>
            {decisionStatus !== "idle" ? (
              <div className="notice">
                <strong>{decisionStatus === "success" ? "Ready" : "Status"}</strong>
                <p>{decisionMessage}</p>
              </div>
            ) : null}
          </div>
          <div className="panel decision-panel">
            <h3>Risk composition</h3>
            <p>Score contributions across decision subsystems.</p>
            <div className="bar-chart">
              <div className="bar-row">
                <span>Bot checks</span>
                <div className="bar-track">
                  <div className="bar-fill" style={{ width: `${percent(botScore)}%` }} />
                </div>
                <strong>{botScore.toFixed(1)}</strong>
              </div>
              <div className="bar-row">
                <span>Behavior anomaly</span>
                <div className="bar-track">
                  <div className="bar-fill alt" style={{ width: `${percent(behaviorScore)}%` }} />
                </div>
                <strong>{behaviorScore.toFixed(1)}</strong>
              </div>
              <div className="bar-row">
                <span>Historical trust</span>
                <div className="bar-track">
                  <div className="bar-fill alt" style={{ width: `${percent(trustScore)}%` }} />
                </div>
                <strong>{trustScore.toFixed(1)}</strong>
              </div>
              <div className="bar-row">
                <span>Overall</span>
                <div className="bar-track">
                  <div className="bar-fill strong" style={{ width: `${percent(overallScore)}%` }} />
                </div>
                <strong>{overallScore.toFixed(1)}</strong>
              </div>
            </div>
            <div className="group-bars">
              {Object.keys(historicalGroupScores).length === 0 ? (
                <div className="empty-state">Group scores will populate after history accrues.</div>
              ) : (
                Object.entries(historicalGroupScores).map(([name, score]) => (
                  <div className="group-bar" key={name}>
                    <span>{name}</span>
                    <div className="bar-track thin">
                      <div className="bar-fill" style={{ width: `${percent(toNumber(score) * 100)}%` }} />
                    </div>
                    <strong>{(toNumber(score) * 100).toFixed(0)}%</strong>
                  </div>
                ))
              )}
            </div>
          </div>
          <div className="panel decision-panel">
            <h3>Deep AI readiness</h3>
            <p>Tracking sessions until vector models are fully online.</p>
            <div className="progress-meter">
              <div className="progress-head">
                <span>Learning progress</span>
                <strong>{deepSessionsSeen}/{deepSessionsRequired}</strong>
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${deepProgress}%` }} />
              </div>
              <div className="progress-meta">
                <span>Remaining</span>
                <strong>{deepSessionsRemaining}</strong>
              </div>
            </div>
            <div className="signal-stack">
              <div className="signal-card">
                <strong>Learning mode</strong>
                <span>{String(deepAi?.learning ?? "-")}</span>
              </div>
              <div className="signal-card">
                <strong>Keyboard vector</strong>
                <span>{String((deepAi?.keyboard as Record<string, unknown> | undefined)?.status || "-")}</span>
              </div>
              <div className="signal-card">
                <strong>Mouse vector</strong>
                <span>{String((deepAi?.mouse as Record<string, unknown> | undefined)?.status || "-")}</span>
              </div>
              <div className="signal-card">
                <strong>Sessions remaining</strong>
                <span>{deepSessionsRemaining}</span>
              </div>
            </div>
            <div className="chip-group">
              <p>Missing signals</p>
              <div className="chip-row">
                {[...missingDeviceSignals, ...missingNetworkSignals].length === 0 ? (
                  <span className="chip chip-ok">All probes ok</span>
                ) : (
                  [...missingDeviceSignals, ...missingNetworkSignals].map((signal, index) => (
                    <span className="chip" key={`${String(signal?.name || "signal")}-${index}`}>
                      {String(signal?.name || "signal")}
                      {signal?.reason ? ` · ${String(signal.reason)}` : ""}
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
        <div className="io-grid">
          <div className="panel">
            <div className="panel-head">
              <div>
                <h3>Decision input</h3>
                <p>Request payload + live session context.</p>
              </div>
              <div className="tag-row">
                <span className="pill">POST /v1/sdk/decision</span>
                <span className="pill">last event: {lastEventAt || "—"}</span>
              </div>
            </div>
            <div className="stat-row">
              <div className="stat-card">
                <span>Session pulse</span>
                <strong>{String(decisionRequest?.session_pulse ?? identity?.session_pulse ?? "-")}</strong>
              </div>
              <div className="stat-card">
                <span>Device client</span>
                <strong>{String(decisionRequest?.device_client_id ?? identity?.device_id ?? "-")}</strong>
              </div>
              <div className="stat-card">
                <span>Org / Workspace</span>
                <strong>{KBIO_ENV.orgCode} / {KBIO_ENV.workspaceCode}</strong>
              </div>
            </div>
            <JsonPanel title="Decision request body" payload={decisionRequest} className="json-tall" />
          </div>
          <div className="panel">
            <div className="panel-head">
              <div>
                <h3>Decision output</h3>
                <p>Normalized engine response with AI + trust verdicts.</p>
              </div>
              <div className="tag-row">
                <span className="pill">status: {decisionStatus}</span>
                <span className="pill">anomaly: {anomalyLevel}</span>
              </div>
            </div>
            <JsonPanel title="SDK decision output" payload={decisionPayload} className="json-tall" />
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill">Latest Payload</span>
            <h2>Full telemetry envelope.</h2>
          </div>
        </div>
        <div className="stat-row">
          <div className="stat-card">
            <span>Mode</span>
            <strong>{latestMode}</strong>
          </div>
          <div className="stat-card">
            <span>Action</span>
            <strong>{latestAction}</strong>
          </div>
          <div className="stat-card">
            <span>Telemetry modules</span>
            <strong>{latestTelemetryKeys.length || 0}</strong>
          </div>
          <div className="stat-card">
            <span>Payload size</span>
            <strong>{latestPayloadSize ? `${latestPayloadSize} bytes` : "-"}</strong>
          </div>
        </div>
        {latestTelemetryKeys.length ? (
          <div className="chip-row">
            {latestTelemetryKeys.map((key) => (
              <span key={key} className="chip">
                {key}
              </span>
            ))}
          </div>
        ) : null}
        <JsonPanel title="Telemetry payload" payload={latestPayload} />
      </section>

      <section className="section section-split">
        <div className="panel">
          <h2>Live identity + diagnostics.</h2>
          <div className="kv-grid">
            <div className="kv">
              <span>Device ID</span>
              <strong>{String(identity?.device_id || "-")}</strong>
            </div>
            <div className="kv">
              <span>Session ID</span>
              <strong>{String(identity?.session_id || "-")}</strong>
            </div>
            <div className="kv">
              <span>Session pulse</span>
              <strong>{String(identity?.session_pulse || 0)}</strong>
            </div>
            <div className="kv">
              <span>Device id source</span>
              <strong>{String(diagnostics?.identity?.device_id_source || "-")}</strong>
            </div>
          </div>
        </div>
        <div className="panel">
          <h2>Actions</h2>
          <div className="action-grid">
            <button
              className="btn ghost"
              type="button"
              onClick={() => void getSdk().track("demo_action", { source: "console" })}
            >
              Send test event
            </button>
            <button
              className="btn ghost"
              type="button"
              onClick={() => void getSdk().flush({ keepalive: true })}
            >
              Flush now
            </button>
            <button
              className="btn ghost"
              type="button"
              onClick={() => void getSdk().requestLocationAccess()}
            >
              Request location
            </button>
            <button
              className="btn ghost"
              type="button"
              onClick={() => void getSdk().requestPeripheralAccess()}
            >
              Request peripherals
            </button>
          </div>
          <div className="field-group">
            <label className="field-label" htmlFor="demo-input">
              Typing sandbox
            </label>
            <input
              id="demo-input"
              className="demo-input"
              placeholder="Type here to generate keyboard events"
            />
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill">Recent Transmissions</span>
            <h2>Latest payload history.</h2>
          </div>
        </div>
        <div className="payload-list">
          {recentPayloads.length === 0 ? (
            <div className="card">
              <h3>No transmissions yet</h3>
              <p>Interact with the page to generate telemetry payloads.</p>
            </div>
          ) : (
            recentPayloads.map((entry) => (
              <div key={entry.id} className="payload-card">
                <div className="payload-meta">
                  <span>{entry.timestamp}</span>
                  <span className="payload-tag">{entry.mode || "continuous"}</span>
                  {entry.action ? <span className="payload-tag">{entry.action}</span> : null}
                </div>
                <div className="json-wrap json-has-head">
                  <div className="json-head">
                    <span>Telemetry payload</span>
                    <div className="json-actions">
                      <CopyButton text={prettyJson(entry.payload)} />
                    </div>
                  </div>
                  <pre className="json-block">{prettyJson(entry.payload)}</pre>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill">Module Payloads</span>
            <h2>Device, network, location, and behavior snapshots.</h2>
          </div>
        </div>
        <div className="details-list">
          <details open>
            <summary>Device alpha payload</summary>
            <JsonPanel title="Device payload" payload={derivedDevicePayload} />
          </details>
          <details>
            <summary>Network alpha payload</summary>
            <JsonPanel title="Network payload" payload={derivedNetworkPayload} />
          </details>
          <details>
            <summary>Location alpha payload</summary>
            <JsonPanel title="Location payload" payload={derivedLocationPayload} />
          </details>
          <details>
            <summary>Keyboard alpha payload</summary>
            <JsonPanel title="Keyboard payload" payload={derivedKeyboardPayload} />
          </details>
          <details>
            <summary>Mouse alpha payload</summary>
            <JsonPanel title="Mouse payload" payload={derivedMousePayload} />
          </details>
        </div>
      </section>
    </div>
  );
}
