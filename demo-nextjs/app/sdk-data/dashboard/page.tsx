"use client";

import Link from "next/link";
import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import { getSdk } from "../../lib/kbio";
import CopyButton from "../../components/CopyButton";

type PulseEntry = {
  id: string;
  timestamp: string;
  sentAtMs: number;
  pulse: number;
  pulseKey: string;
  sessionId: string;
  mode?: string;
  action?: string;
  keyboardCount: number;
  mouseCount: number;
  payload: Record<string, unknown>;
  decision?: Record<string, unknown>;
  decisionStatus?: "idle" | "loading" | "ready" | "error" | "missing_user";
  decisionLatencyMs?: number;
};

function prettyJson(payload: Record<string, unknown> | null): string {
  if (!payload) return "";
  return JSON.stringify(payload, null, 2);
}

function asRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

function hasValue(value: unknown): boolean {
  return !(value === null || value === undefined || value === "");
}

function toNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function formatValue(value: unknown): string {
  if (!hasValue(value)) return "--";
  if (typeof value === "number") return Number.isFinite(value) ? `${value}` : "--";
  if (typeof value === "boolean") return value ? "true" : "false";
  return String(value);
}

export default function DashboardPage() {
  const [pulses, setPulses] = useState<PulseEntry[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [cadenceLabel, setCadenceLabel] = useState("Every 30 seconds");
  const [minKeyboardLabel, setMinKeyboardLabel] = useState("20+ keyboard events");
  const [pulseFilter, setPulseFilter] = useState<"all" | "critical" | "continuous">("all");
  const listRef = useRef<HTMLDivElement>(null);
  const seededRef = useRef(false);

  useEffect(() => {
    const sdk = getSdk();
    const intervalMs = sdk.config?.transmission?.minContinuousIntervalMs ?? 30000;
    const minKeyboard = sdk.config?.transmission?.minKeyboardEventsForPulse ?? 20;
    setCadenceLabel(`Every ${Math.round(intervalMs / 1000)} seconds`);
    setMinKeyboardLabel(`${minKeyboard}+ keyboard events`);

    const unsubscribe = sdk.on((event) => {
      if (event.type === "telemetry") {
        const payload = event.payload as Record<string, unknown>;
        const pulse = Number(payload.session_pulse || 0);
        const sessionId = String(payload.session_id || "");
        const pulseKey = `${sessionId}:${pulse}`;
        const sentAtMs = Number.isFinite(Date.parse(event.timestamp))
          ? Date.parse(event.timestamp)
          : Date.now();
        const envelope = (payload.payload || payload) as Record<string, unknown>;
        const telemetry = (envelope.telemetry || {}) as Record<string, unknown>;
        const keyboardCount = Array.isArray((telemetry.keyboard as any)?.events)
          ? (telemetry.keyboard as any).events.length
          : 0;
        const mouseCount = Array.isArray((telemetry.mouse as any)?.gestures)
          ? (telemetry.mouse as any).gestures.length
          : 0;

        const entry: PulseEntry = {
          id: event.id,
          timestamp: event.timestamp,
          sentAtMs,
          pulse,
          pulseKey,
          sessionId,
          mode: String(payload.mode || "") || undefined,
          action: String(payload.action || "") || undefined,
          keyboardCount,
          mouseCount,
          payload,
          decisionStatus: "loading"
        };

        setPulses((prev) => {
          const next = [entry, ...prev];
          if (!selectedId) {
            setSelectedId(entry.id);
          }
          return next;
        });
        return;
      }

      if (event.type === "decision") {
        const payload = event.payload as Record<string, unknown>;
        const sessionId = String(payload.session_id || "");
        const sessionPulse = Number(payload.session_pulse || 0);
        const pulseKey = `${sessionId}:${sessionPulse}`;

        if (event.name === "decision_received") {
          const response = payload.response as Record<string, unknown> | undefined;
          const decisionAtMs = Number.isFinite(Date.parse(event.timestamp))
            ? Date.parse(event.timestamp)
            : Date.now();
          setPulses((prev) =>
            prev.map((item) =>
              item.pulseKey === pulseKey
                ? {
                    ...item,
                    decision: response,
                    decisionStatus: "ready",
                    decisionLatencyMs: Math.max(0, decisionAtMs - item.sentAtMs)
                  }
                : item
            )
          );
          return;
        }

        if (event.name === "decision_skipped") {
          setPulses((prev) =>
            prev.map((item) =>
              item.pulseKey === pulseKey ? { ...item, decisionStatus: "missing_user" } : item
            )
          );
          return;
        }

        if (event.name === "decision_failed") {
          setPulses((prev) =>
            prev.map((item) =>
              item.pulseKey === pulseKey ? { ...item, decisionStatus: "error" } : item
            )
          );
        }
      }
    });

    return () => {
      unsubscribe();
    };
  }, [selectedId]);

  useEffect(() => {
    if (seededRef.current) return;
    seededRef.current = true;
    const win = window as unknown as {
      __kbioBuffer?: {
        pulses?: PulseEntry[];
        decisions?: Record<
          string,
          { timestamp: string; response?: Record<string, unknown>; status?: string }
        >;
      };
    };
    const buffer = win.__kbioBuffer;
    if (!buffer?.pulses?.length) return;
    const seeded: PulseEntry[] = buffer.pulses.map((entry): PulseEntry => {
      const decision = buffer.decisions?.[entry.pulseKey];
      if (!decision) return entry;
      if (decision.status === "ready") {
        const decisionAtMs = Number.isFinite(Date.parse(decision.timestamp))
          ? Date.parse(decision.timestamp)
          : Date.now();
        return {
          ...entry,
          decision: decision.response,
          decisionStatus: "ready",
          decisionLatencyMs: Math.max(0, decisionAtMs - entry.sentAtMs)
        };
      }
      if (decision.status === "error") {
        return { ...entry, decisionStatus: "error" };
      }
      if (decision.status === "missing_user") {
        return { ...entry, decisionStatus: "missing_user" };
      }
      return entry;
    });
    setPulses(seeded);
    if (!selectedId && seeded.length) {
      setSelectedId(seeded[0].id);
    }
  }, [selectedId]);

  const selected = useMemo(
    () => pulses.find((entry) => entry.id === selectedId) || null,
    [pulses, selectedId]
  );

  const filteredPulses = useMemo(() => {
    if (pulseFilter === "all") return pulses;
    if (pulseFilter === "critical") {
      return pulses.filter((entry) => entry.action || entry.mode === "single_event");
    }
    return pulses.filter((entry) => !entry.action && entry.mode !== "single_event");
  }, [pulseFilter, pulses]);

  const healthStats = useMemo(() => {
    const total = filteredPulses.length;
    const ready = filteredPulses.filter((entry) => entry.decisionStatus === "ready").length;
    const error = filteredPulses.filter((entry) => entry.decisionStatus === "error").length;
    const missing = filteredPulses.filter((entry) => entry.decisionStatus === "missing_user").length;
    const pending = total - ready - error - missing;
    const critical = filteredPulses.filter(
      (entry) => entry.action || entry.mode === "single_event"
    ).length;
    const continuous = total - critical;
    const latencies = filteredPulses
      .map((entry) => entry.decisionLatencyMs)
      .filter((value): value is number => typeof value === "number");
    const avgLatency = latencies.length
      ? Math.round(latencies.reduce((acc, value) => acc + value, 0) / latencies.length)
      : 0;
    const successRate = total ? Math.round((ready / total) * 100) : 0;
    return {
      total,
      ready,
      pending,
      error,
      missing,
      critical,
      continuous,
      avgLatency,
      successRate
    };
  }, [filteredPulses]);

  const activityStats = useMemo(() => {
    const totalPulses = pulses.length;
    const totalEvents = pulses.reduce(
      (acc, entry) => acc + entry.keyboardCount + entry.mouseCount,
      0
    );
    const peakEvents = pulses.reduce(
      (max, entry) => Math.max(max, entry.keyboardCount + entry.mouseCount),
      0
    );
    const avgEvents = totalPulses ? Math.round(totalEvents / totalPulses) : 0;
    const latest = pulses[0];
    const latestLatency =
      latest?.decisionLatencyMs !== undefined ? `${latest.decisionLatencyMs} ms` : "Pending";
    const ready = pulses.filter((entry) => entry.decisionStatus === "ready").length;
    const readyRate = totalPulses ? Math.round((ready / totalPulses) * 100) : 0;
    return {
      totalPulses,
      totalEvents,
      peakEvents,
      avgEvents,
      latestLatency,
      readyRate
    };
  }, [pulses]);

  useEffect(() => {
    if (!filteredPulses.length) return;
    if (!selectedId || !filteredPulses.some((entry) => entry.id === selectedId)) {
      setSelectedId(filteredPulses[0].id);
    }
  }, [filteredPulses, selectedId]);

  useEffect(() => {
    if (!listRef.current) return;
    listRef.current.scrollTo({ top: 0, behavior: "smooth" });
  }, [filteredPulses.length, pulseFilter]);

  const chartMax = Math.max(
    1,
    ...filteredPulses.map((entry) => entry.keyboardCount + entry.mouseCount)
  );

  const latestPulseId = filteredPulses[0]?.id;

  return (
    <div className="page dashboard-page">
      <section className="hero dashboard-hero">
        <div className="hero-grid">
          <div>
            <span className="badge">Decision Dashboard</span>
            <h1>Live decision stream with full AI verdicts.</h1>
            <p>
              Each pulse streams telemetry to the backend and triggers a structured decision
              response. Select a pulse to inspect the raw input and the full output payload.
            </p>
            <div className="hero-actions">
              <Link className="btn primary" href="/sdk-data/demo">
                Open Live Console
              </Link>
              <Link className="btn ghost" href="/sdk-data/transfer">
                Transfer Flow
              </Link>
            </div>
          </div>
          <div className="signal-stack">
            <div className="signal-card">
              <strong>Mode</strong>
              <span>Continuous auth</span>
            </div>
            <div className="signal-card">
              <strong>Cadence</strong>
              <span>{cadenceLabel}</span>
            </div>
            <div className="signal-card">
              <strong>Gate</strong>
              <span>{minKeyboardLabel}</span>
            </div>
          </div>
        </div>
        <div className="hero-metrics">
          <div className="metric-card">
            <span>Live pulses</span>
            <strong>{activityStats.totalPulses}</strong>
          </div>
          <div className="metric-card">
            <span>Events captured</span>
            <strong>{activityStats.totalEvents}</strong>
          </div>
          <div className="metric-card">
            <span>Peak intensity</span>
            <strong>{activityStats.peakEvents}</strong>
          </div>
          <div className="metric-card">
            <span>Avg events/pulse</span>
            <strong>{activityStats.avgEvents}</strong>
          </div>
          <div className="metric-card">
            <span>Latest latency</span>
            <strong>{activityStats.latestLatency}</strong>
          </div>
          <div className="metric-card">
            <span>Ready rate</span>
            <strong>{activityStats.readyRate}%</strong>
          </div>
        </div>
        <div className="hero-marquee">
          <div className="marquee-track">
            <span>LIVE TELEMETRY</span>
            <span>DEEP AI VERIFIED</span>
            <span>VECTOR STORE READY</span>
            <span>TRUST SCORE STREAM</span>
            <span>BEHAVIORAL GRAPH</span>
            <span>LIVE TELEMETRY</span>
            <span>DEEP AI VERIFIED</span>
            <span>VECTOR STORE READY</span>
            <span>TRUST SCORE STREAM</span>
            <span>BEHAVIORAL GRAPH</span>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill">Decision Health</span>
            <h2>Decision pipeline status.</h2>
          </div>
        </div>
        <div className="stat-grid">
          <div className="stat">
            <strong>{healthStats.total}</strong>
            <span>Total pulses</span>
          </div>
          <div className="stat">
            <strong>{healthStats.ready}</strong>
            <span>Decisions ready</span>
          </div>
          <div className="stat">
            <strong>{healthStats.pending}</strong>
            <span>Pending</span>
          </div>
          <div className="stat">
            <strong>{healthStats.error}</strong>
            <span>Errors</span>
          </div>
          <div className="stat">
            <strong>{healthStats.avgLatency} ms</strong>
            <span>Avg latency</span>
          </div>
          <div className="stat">
            <strong>{healthStats.successRate}%</strong>
            <span>Success rate</span>
          </div>
          <div className="stat">
            <strong>{healthStats.critical}</strong>
            <span>Critical actions</span>
          </div>
          <div className="stat">
            <strong>{healthStats.continuous}</strong>
            <span>Continuous pulses</span>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill">Pulse Timeline</span>
            <h2>Live pulse graph.</h2>
          </div>
          <div className="pulse-sparkline">
            {filteredPulses
              .slice(0, 28)
              .map((entry) => (
                <span
                  key={`spark-${entry.id}`}
                  style={{
                    height: `${Math.max(
                      20,
                      Math.round(((entry.keyboardCount + entry.mouseCount) / chartMax) * 100)
                    )}%`
                  }}
                />
              ))}
          </div>
        </div>
        <div className="pulse-chart">
          {filteredPulses.length === 0 ? (
            <div className="card">
              <h3>No pulses yet</h3>
              <p>Stay on the page and keep typing/moving to generate continuous auth pulses.</p>
            </div>
          ) : (
            filteredPulses
              .slice()
              .reverse()
              .map((entry) => {
                const height = Math.max(
                  6,
                  Math.round(
                    ((entry.keyboardCount + entry.mouseCount) / chartMax) * 100
                  )
                );
                const isCritical = Boolean(entry.action || entry.mode === "single_event");
                return (
                  <button
                    key={entry.id}
                    className="pulse-bar"
                    type="button"
                    style={{ height: `${height}%` }}
                    data-active={entry.id === selectedId}
                    data-critical={isCritical ? "true" : "false"}
                    title={`Pulse ${entry.pulse} • ${entry.keyboardCount} keys • ${entry.mouseCount} gestures`}
                    onClick={() => setSelectedId(entry.id)}
                  />
                );
              })
          )}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="pill">Session Timeline</span>
            <h2>Every pulse across the session.</h2>
          </div>
          <span className="pulse-count">{pulses.length} pulses</span>
        </div>
        <div className="timeline-strip">
          <div className="timeline-track">
            {pulses
              .slice()
              .reverse()
              .map((entry) => {
                const isCritical = Boolean(entry.action || entry.mode === "single_event");
                const label = entry.action || entry.mode || "continuous";
                return (
                  <button
                    key={`timeline-${entry.id}`}
                    type="button"
                    className="timeline-dot"
                    data-active={entry.id === selectedId}
                    data-critical={isCritical ? "true" : "false"}
                    title={`Pulse ${entry.pulse} • ${label}`}
                    onClick={() => setSelectedId(entry.id)}
                  >
                    <span>Pulse {entry.pulse}</span>
                    <small>{label}</small>
                  </button>
                );
              })}
          </div>
        </div>
      </section>

      <section className="section section-split">
        <div className="panel">
          <div className="decision-head">
            <div>
              <h2>Pulse stream</h2>
              <p>Pick a pulse to inspect telemetry inputs and decision outputs.</p>
              <span className="pulse-count">{filteredPulses.length} pulses captured</span>
            </div>
            <div className="pulse-filter">
              <button
                type="button"
                className="pulse-filter-btn"
                data-active={pulseFilter === "all"}
                onClick={() => setPulseFilter("all")}
              >
                All
              </button>
              <button
                type="button"
                className="pulse-filter-btn"
                data-active={pulseFilter === "critical"}
                onClick={() => setPulseFilter("critical")}
              >
                Critical
              </button>
              <button
                type="button"
                className="pulse-filter-btn"
                data-active={pulseFilter === "continuous"}
                onClick={() => setPulseFilter("continuous")}
              >
                Continuous
              </button>
            </div>
          </div>
          <div className="pulse-list" ref={listRef}>
            {filteredPulses.length === 0 ? (
              <div className="notice">
                <strong>Waiting for pulses</strong>
                <p>Login and keep typing to send the next pulse.</p>
              </div>
            ) : (
              filteredPulses.map((entry) => {
                const isCritical = Boolean(entry.action || entry.mode === "single_event");
                const latencyLabel =
                  entry.decisionLatencyMs !== undefined
                    ? `${entry.decisionLatencyMs} ms`
                    : "Pending";
                const status =
                  entry.decisionStatus === "ready"
                    ? "ready"
                    : entry.decisionStatus === "error"
                      ? "error"
                      : entry.decisionStatus === "missing_user"
                        ? "missing"
                        : "loading";
                return (
                  <button
                    key={entry.id}
                    className="pulse-row"
                    type="button"
                    data-active={entry.id === selectedId}
                    data-latest={entry.id === latestPulseId ? "true" : "false"}
                    onClick={() => setSelectedId(entry.id)}
                  >
                    <div>
                      <strong>Pulse {entry.pulse}</strong>
                      <span>{entry.timestamp}</span>
                      {isCritical ? (
                        <span className="pulse-tag" data-critical="true">
                          {entry.action || "critical"}
                        </span>
                      ) : (
                        <span className="pulse-tag" data-critical="false">
                          continuous
                        </span>
                      )}
                    </div>
                    <div className="pulse-meta">
                      <span>{entry.mode || "continuous"}</span>
                      <span>{entry.keyboardCount} keys</span>
                      <span>{entry.mouseCount} gestures</span>
                      <span>{latencyLabel}</span>
                      <span className="status-pill" data-state={status}>
                        {status}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="panel">
          <h2>Selected pulse</h2>
          {selected ? (
            <>
              {(() => {
                const decisionEvent =
                  (selected.decision as { kbio_sdk?: { event?: { mode?: string; action?: string } } })
                    ?.kbio_sdk?.event || null;
                const vectorStore =
                  (selected.decision as { kbio_sdk?: { vector_store?: { status?: string } } })
                    ?.kbio_sdk?.vector_store || null;
                const botSummary =
                  (selected.decision as { kbio_sdk?: { bot_checks?: { summary?: { overall_bot_score?: number } } } })
                    ?.kbio_sdk?.bot_checks?.summary || null;
                const deepAi =
                  (selected.decision as { kbio_sdk?: { deep_ai?: { status?: string; learning?: boolean } } })
                    ?.kbio_sdk?.deep_ai || null;
                const historical =
                  (selected.decision as { kbio_sdk?: { historical_checks?: { trust_score?: number } } })
                    ?.kbio_sdk?.historical_checks || null;
                const aiScores =
                  (selected.decision as { kbio_sdk?: { ai_scores?: { overall_score_100?: number } } })
                    ?.kbio_sdk?.ai_scores || null;
                const envelope = asRecord(
                  (selected.payload as Record<string, unknown> & { payload?: unknown }).payload ??
                    selected.payload
                );
                const envelopeAny = envelope as Record<string, any>;
                const telemetry = asRecord(envelopeAny.telemetry);
                const device = asRecord(
                  envelopeAny.device ??
                    envelopeAny.device_fingerprint ??
                    envelopeAny.device_profile ??
                    envelopeAny.client
                );
                const browser = asRecord((device as Record<string, any>).browser);
                const privacy = asRecord(envelopeAny.privacy);
                const suppression = asRecord((privacy as Record<string, any>).suppression);
                const network = asRecord(envelopeAny.network ?? envelopeAny.network_location);
                const location = asRecord(envelopeAny.location ?? (network as Record<string, any>).location);
                const decisionRoot = asRecord(selected.decision);
                const decisionRootAny = decisionRoot as Record<string, any>;
                const decisionSdk = asRecord(decisionRootAny.kbio_sdk);
                const decisionComponents = asRecord(decisionRootAny.components);
                const decisionScores = asRecord(
                  decisionRootAny.ai_scores ?? (decisionSdk as Record<string, any>).ai_scores
                );
                const decisionLabel =
                  decisionEvent?.action
                    ? `${decisionEvent.action} (${decisionEvent.mode || "continuous"})`
                    : decisionEvent?.mode || selected.mode || "continuous";
                const vectorStoreLabel = vectorStore?.status || "unknown";
                const botScore =
                  typeof botSummary?.overall_bot_score === "number"
                    ? Math.round(botSummary.overall_bot_score)
                    : null;
                const trustScore =
                  typeof historical?.trust_score === "number"
                    ? Math.round(historical.trust_score * 100)
                    : null;
                const overallScore =
                  typeof aiScores?.overall_score_100 === "number"
                    ? Math.round(aiScores.overall_score_100)
                    : null;
                const deepAiStatus = deepAi?.status || "unknown";
                const ringScore = overallScore ?? trustScore ?? botScore ?? 0;
                const ringValue = Math.max(0, Math.min(100, Math.round(ringScore)));
                const ringLabel =
                  overallScore !== null
                    ? "Overall"
                    : trustScore !== null
                      ? "Trust"
                      : botScore !== null
                        ? "Bot score"
                        : "Score";
                const ringTone =
                  ringValue > 80 ? "clean" : ringValue > 60 ? "watch" : ringValue > 0 ? "risk" : "idle";
                const inputHighlights = [
                  { label: "Session", value: selected.sessionId || envelopeAny.session_id },
                  {
                    label: "Platform",
                    value:
                      (device as Record<string, any>).platform ||
                      (device as Record<string, any>).os ||
                      envelopeAny.platform
                  },
                  {
                    label: "Browser",
                    value:
                      (browser as Record<string, any>).brand ||
                      (browser as Record<string, any>).name
                  },
                  {
                    label: "Consent",
                    value:
                      (privacy as Record<string, any>).consent_state ||
                      (privacy as Record<string, any>).consent
                  },
                  {
                    label: "Collection",
                    value: (privacy as Record<string, any>).collection_tier
                  },
                  {
                    label: "Region",
                    value:
                      (location as Record<string, any>).region ||
                      (location as Record<string, any>).country
                  },
                  {
                    label: "Suppressed keys",
                    value: (suppression as Record<string, any>).keyboard_suppressed_events
                  },
                  {
                    label: "Suppressed mouse",
                    value: (suppression as Record<string, any>).mouse_suppressed_events
                  }
                ].filter((item) => hasValue(item.value));
                const decisionHighlights = [
                  {
                    label: "Decision status",
                    value: decisionRootAny.status || selected.decisionStatus
                  },
                  { label: "Model", value: decisionRootAny.model_version },
                  { label: "Feature set", value: decisionRootAny.feature_version },
                  { label: "Vector dim", value: decisionRootAny.vector_dim },
                  { label: "Samples", value: decisionRootAny.sample_count },
                  { label: "Feature count", value: decisionComponents.feature_count },
                  { label: "Vector norm", value: decisionComponents.vector_norm },
                  { label: "Gated", value: decisionComponents.gated }
                ].filter((item) => hasValue(item.value));
                const inputChips = [
                  selected.mode || envelopeAny.mode,
                  selected.action || envelopeAny.action,
                  (device as Record<string, any>).mobile === true
                    ? "mobile"
                    : (device as Record<string, any>).mobile === false
                      ? "desktop"
                      : null,
                  telemetry && Object.keys(telemetry).length ? "telemetry" : null,
                  (privacy as Record<string, any>).consent_state
                    ? `consent:${(privacy as Record<string, any>).consent_state}`
                    : null
                ].filter(Boolean) as string[];
                const decisionChips = [
                  decisionRootAny.status,
                  decisionRootAny.model_version,
                  decisionRootAny.feature_version,
                  deepAiStatus && deepAiStatus !== "unknown" ? `deep-ai:${deepAiStatus}` : null,
                  vectorStoreLabel && vectorStoreLabel !== "unknown"
                    ? `vector:${vectorStoreLabel}`
                    : null
                ].filter(Boolean) as string[];
                const scoreItems = [
                  {
                    label: "Overall",
                    value:
                      overallScore ??
                      toNumber((decisionScores as Record<string, any>).overall_score_100)
                  },
                  {
                    label: "Keyboard bot",
                    value: toNumber((decisionScores as Record<string, any>).keyboard_bot_score)
                  },
                  {
                    label: "Mouse bot",
                    value: toNumber((decisionScores as Record<string, any>).mouse_bot_score)
                  },
                  {
                    label: "Device/network",
                    value: toNumber((decisionScores as Record<string, any>).device_network_bot_score)
                  }
                ].filter((item) => item.value !== null) as { label: string; value: number }[];
                const payloadKeyCount = Object.keys(envelope).length;
                const decisionKeyCount = selected.decision ? Object.keys(selected.decision).length : 0;
                const inputText = prettyJson(selected.payload);
                const decisionText = selected.decision ? prettyJson(selected.decision) : "";
                const totalEvents = selected.keyboardCount + selected.mouseCount;
                const keyboardPct = totalEvents
                  ? Math.round((selected.keyboardCount / totalEvents) * 100)
                  : 0;
                const mousePct = totalEvents
                  ? Math.round((selected.mouseCount / totalEvents) * 100)
                  : 0;
                const profileMetrics = [
                  {
                    label: "Overall score",
                    value:
                      overallScore ??
                      toNumber((decisionScores as Record<string, any>).overall_score_100)
                  },
                  { label: "Trust index", value: trustScore },
                  {
                    label: "Keyboard bot",
                    value: toNumber((decisionScores as Record<string, any>).keyboard_bot_score)
                  },
                  {
                    label: "Device network",
                    value: toNumber((decisionScores as Record<string, any>).device_network_bot_score)
                  }
                ].filter((item) => item.value !== null) as { label: string; value: number }[];
                const profileSignals = [
                  {
                    label: "Decision latency",
                    value:
                      selected.decisionLatencyMs !== undefined
                        ? `${selected.decisionLatencyMs} ms`
                        : "Pending"
                  },
                  { label: "Session mode", value: selected.mode || envelopeAny.mode },
                  { label: "Deep AI", value: deepAiStatus },
                  { label: "Vector store", value: vectorStoreLabel },
                  { label: "Model", value: decisionRootAny.model_version }
                ].filter((item) => hasValue(item.value));

                return (
                  <>
                    <div className="selected-hero">
                      <div>
                        <span className="eyebrow">Pulse {selected.pulse}</span>
                        <h3>{decisionLabel}</h3>
                        <p>
                          Live telemetry snapshot with real-time decisioning. Updated {selected.timestamp}.
                        </p>
                        <div className="chip-row">
                          {inputChips.map((chip) => (
                            <span key={`input-${chip}`} className="chip">
                              {chip}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div
                        className="score-ring"
                        data-tone={ringTone}
                        style={{ "--score": `${ringValue}%` } as CSSProperties}
                      >
                        <span>{formatValue(ringValue)}</span>
                        <small>{ringLabel}</small>
                      </div>
                      <div className="verdict-card">
                        <span className="eyebrow">Decision verdict</span>
                        <strong>{decisionRootAny.status || selected.decisionStatus || "idle"}</strong>
                        <span className="status-pill" data-state={selected.decisionStatus || "idle"}>
                          {selected.decisionStatus || "idle"}
                        </span>
                        <div className="chip-row">
                          {decisionChips.map((chip) => (
                            <span key={`decision-${chip}`} className="chip">
                              {chip}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                    <div className="kv-grid">
                      <div className="kv">
                        <span>Pulse ID</span>
                        <strong>{selected.pulse}</strong>
                      </div>
                      <div className="kv">
                        <span>Decision status</span>
                        <strong>{selected.decisionStatus || "idle"}</strong>
                      </div>
                      <div className="kv">
                        <span>Decision event</span>
                        <strong>{decisionLabel}</strong>
                      </div>
                      <div className="kv">
                        <span>Decision latency</span>
                        <strong>
                          {selected.decisionLatencyMs !== undefined
                            ? `${selected.decisionLatencyMs} ms`
                            : "Pending"}
                        </strong>
                      </div>
                      <div className="kv">
                        <span>Vector store</span>
                        <strong>{vectorStoreLabel}</strong>
                      </div>
                      <div className="kv">
                        <span>Keyboard events</span>
                        <strong>{selected.keyboardCount}</strong>
                      </div>
                      <div className="kv">
                        <span>Mouse gestures</span>
                        <strong>{selected.mouseCount}</strong>
                      </div>
                    </div>
                    <div className="stat-grid">
                      <div className="stat">
                        <strong>{botScore !== null ? botScore : "--"}</strong>
                        <span>Bot score</span>
                      </div>
                      <div className="stat">
                        <strong
                          className="status-pill"
                          data-state={deepAi?.learning ? "learning" : deepAiStatus}
                        >
                          {deepAiStatus}
                        </strong>
                        <span>Deep AI status</span>
                      </div>
                      <div className="stat">
                        <strong>{trustScore !== null ? trustScore : "--"}</strong>
                        <span>Historical trust</span>
                      </div>
                      <div className="stat">
                        <strong>{overallScore !== null ? overallScore : "--"}</strong>
                        <span>Overall score</span>
                      </div>
                    </div>
                    <div className="ai-profile">
                      <div className="profile-card">
                        <div className="profile-head">
                          <span className="eyebrow">AI profile</span>
                          <h3>Trust signature</h3>
                          <p>Real-time profile derived from the session decision vector.</p>
                        </div>
                        <div className="profile-orbit">
                          <svg viewBox="0 0 120 120" aria-hidden="true">
                            <g className="orbit-base">
                              {profileMetrics.slice(0, 4).map((item, index) => {
                                const radius = 46 - index * 8;
                                const circumference = 2 * Math.PI * radius;
                                const value = Math.max(0, Math.min(100, item.value));
                                const dash = (value / 100) * circumference;
                                return (
                                  <circle
                                    key={`orbit-${item.label}`}
                                    className="orbit-ring"
                                    data-tone={`${index}`}
                                    cx="60"
                                    cy="60"
                                    r={radius}
                                    strokeDasharray={`${dash} ${circumference}`}
                                  />
                                );
                              })}
                            </g>
                          </svg>
                          <div className="orbit-center" data-tone={ringTone}>
                            <strong>{ringValue}</strong>
                            <span>{ringLabel}</span>
                          </div>
                        </div>
                        <div className="profile-meter-grid">
                          {profileMetrics.map((item) => {
                            const value = Math.max(0, Math.min(100, item.value));
                            return (
                              <div key={`profile-${item.label}`} className="profile-meter">
                                <div className="profile-meter-label">
                                  <span>{item.label}</span>
                                  <span>{Math.round(item.value)}%</span>
                                </div>
                                <div
                                  className="profile-meter-bar"
                                  style={{ "--value": `${value}%` } as CSSProperties}
                                >
                                  <span />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                      <div className="profile-card profile-card-alt">
                        <div className="profile-head">
                          <span className="eyebrow">Behavior mix</span>
                          <h3>Live input balance</h3>
                          <p>Keyboard vs pointer energy captured for this pulse.</p>
                        </div>
                        {totalEvents ? (
                          <>
                            <div className="behavior-bar">
                              <span
                                className="behavior-segment"
                                data-kind="keyboard"
                                style={{ width: `${keyboardPct}%` } as CSSProperties}
                              />
                              <span
                                className="behavior-segment"
                                data-kind="mouse"
                                style={{ width: `${mousePct}%` } as CSSProperties}
                              />
                            </div>
                            <div className="behavior-meta">
                              <span>{keyboardPct}% keyboard</span>
                              <span>{mousePct}% mouse</span>
                            </div>
                          </>
                        ) : (
                          <div className="behavior-empty">No input events yet.</div>
                        )}
                        <div className="profile-signal-grid">
                          {profileSignals.map((item) => (
                            <div key={`signal-${item.label}`} className="profile-signal">
                              <span>{item.label}</span>
                              <strong>{formatValue(item.value)}</strong>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                    <div className="insight-grid">
                      <div className="insight-card">
                        <div className="insight-head">
                          <div>
                            <span className="eyebrow">Input summary</span>
                            <h3>Telemetry snapshot</h3>
                          </div>
                          <span className="insight-meta">{payloadKeyCount} keys</span>
                        </div>
                        <div className="insight-kv">
                          {inputHighlights.map((item) => (
                            <div key={`input-${item.label}`} className="insight-tile">
                              <span>{item.label}</span>
                              <strong>{formatValue(item.value)}</strong>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="insight-card">
                        <div className="insight-head">
                          <div>
                            <span className="eyebrow">Decision summary</span>
                            <h3>Verdict payload</h3>
                          </div>
                          <span className="insight-meta">{decisionKeyCount} keys</span>
                        </div>
                        <div className="insight-kv">
                          {decisionHighlights.map((item) => (
                            <div key={`decision-${item.label}`} className="insight-tile">
                              <span>{item.label}</span>
                              <strong>{formatValue(item.value)}</strong>
                            </div>
                          ))}
                        </div>
                        {scoreItems.length ? (
                          <div className="meter-stack">
                            {scoreItems.map((item) => {
                              const value = Math.max(0, Math.min(100, item.value));
                              return (
                                <div key={`score-${item.label}`} className="meter-row">
                                  <div className="meter-label">
                                    <span>{item.label}</span>
                                    <span>{Math.round(item.value)}%</span>
                                  </div>
                                  <div
                                    className="meter"
                                    style={{ "--value": `${value}%` } as CSSProperties}
                                  >
                                    <span />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        ) : null}
                      </div>
                    </div>
                    <div className="json-wrap">
                      <div className="json-head">
                        <div>
                          <h3>Input payload</h3>
                          <p>Raw telemetry envelope, untouched.</p>
                        </div>
                        <div className="json-actions">
                          <span className="json-count">{payloadKeyCount} keys</span>
                          <CopyButton text={inputText} />
                        </div>
                      </div>
                      <pre className="json-block json-block-full">
                        {inputText}
                      </pre>
                    </div>
                    <div className="json-wrap">
                      <div className="json-head">
                        <div>
                          <h3>Output decision</h3>
                          <p>Full inference response with scoring metadata.</p>
                        </div>
                        <div className="json-actions">
                          <span className="json-count">{decisionKeyCount} keys</span>
                          {selected.decision ? <CopyButton text={decisionText} /> : null}
                        </div>
                      </div>
                      <pre className="json-block json-block-full">
                        {selected.decision ? decisionText : "Decision pending."}
                      </pre>
                    </div>
                  </>
                );
              })()}
            </>
          ) : (
            <div className="notice">
              <strong>No pulse selected</strong>
              <p>Select a pulse from the left to inspect details.</p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
