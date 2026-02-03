"use client";

import { useEffect, useRef, useState } from "react";
import { getSdk } from "../lib/kbio";

const VERSION = "0.3.0";

const formatEventTime = (timestamp: string) =>
  new Date(timestamp).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });

type WidgetStats = {
  deviceId: string;
  sessionId: string;
  username: string;
  pulse: number;
  keyboard: number;
  mouse: number;
  sensors: number;
  total: number;
  fingerprint: string;
  lastPayloadAt: string;
};

type WidgetEvent = {
  id: string;
  label: string;
  detail?: string;
  ts: string;
  tone?: "critical" | "info" | "warn";
};

const EMPTY_STATS: WidgetStats = {
  deviceId: "Initializing...",
  sessionId: "Initializing...",
  username: "Unknown",
  pulse: 0,
  keyboard: 0,
  mouse: 0,
  sensors: 0,
  total: 0,
  fingerprint: "Collecting...",
  lastPayloadAt: "No payloads"
};

export default function SdkStatusWidget() {
  const [stats, setStats] = useState<WidgetStats>(EMPTY_STATS);
  const [collapsed, setCollapsed] = useState(false);
  const [events, setEvents] = useState<WidgetEvent[]>([]);
  const lastPulseRef = useRef<number>(0);
  const readyLoggedRef = useRef(false);
  const localIdRef = useRef(0);

  useEffect(() => {
    const sdk = getSdk();
    const debugEnabled = Boolean(sdk.config?.debug);

    const makeLocalId = () => {
      localIdRef.current += 1;
      return `local-${Date.now()}-${localIdRef.current}`;
    };

    const pushEvent = (entry: WidgetEvent) => {
      setEvents((prev) => [entry, ...prev].slice(0, 6));
    };

    const updateStats = () => {
      const identity = sdk.getIdentity() as {
        device_id?: string;
        session_id?: string;
        session_pulse?: number;
        username?: string;
      };
      const bufferStats = sdk.getBufferStats ? sdk.getBufferStats() : { keyboard: 0, mouse: 0, sensors: 0 };

      setStats((prev) => ({
        ...prev,
        deviceId: identity.device_id || "Loading...",
        sessionId: identity.session_id || "Loading...",
        username: identity.username || "Unknown",
        pulse: identity.session_pulse || 0,
        keyboard: bufferStats.keyboard,
        mouse: bufferStats.mouse,
        sensors: bufferStats.sensors,
        total: bufferStats.keyboard + bufferStats.mouse + bufferStats.sensors,
        fingerprint: "Active"
      }));
    };

    updateStats();

    if (debugEnabled) {
      sdk.ready.then(() => {
        if (readyLoggedRef.current) return;
        readyLoggedRef.current = true;
        const identity = sdk.getIdentity() as { session_id?: string; device_id?: string };
        pushEvent({
          id: makeLocalId(),
          label: "sdk_ready",
          detail: identity.session_id ? `session ${identity.session_id}` : undefined,
          ts: new Date().toISOString(),
          tone: "info"
        });
      });
    }

    const unsubscribe = sdk.on((event) => {
      if (event.type === "telemetry") {
        setStats((prev) => ({
          ...prev,
          lastPayloadAt: event.timestamp
        }));
      }

      if (!debugEnabled) return;

      if (event.type === "telemetry") {
        const payload = event.payload as Record<string, unknown>;
        const mode = payload.mode;
        const action = payload.action;
        pushEvent({
          id: event.id,
          label: mode === "single_event" ? "critical_event" : "telemetry",
          detail: typeof action === "string" ? action : event.name,
          ts: event.timestamp,
          tone: mode === "single_event" ? "critical" : "info"
        });
        return;
      }

      if (event.type === "log") {
        const level = typeof event.level === "string" ? event.level : "info";
        pushEvent({
          id: event.id,
          label: `log:${level}`,
          detail: event.name,
          ts: event.timestamp,
          tone: level === "error" || level === "warn" ? "warn" : "info"
        });
        return;
      }

      if (event.type === "decision") {
        const payload = event.payload as Record<string, unknown>;
        const reason = payload.reason;
        pushEvent({
          id: event.id,
          label: "decision",
          detail: typeof reason === "string" ? `${event.name} (${reason})` : event.name,
          ts: event.timestamp,
          tone: "info"
        });
      }
    });

    const interval = window.setInterval(updateStats, 1000);

    return () => {
      unsubscribe();
      window.clearInterval(interval);
    };
  }, []);

  const pulseDelta = stats.pulse - lastPulseRef.current;
  lastPulseRef.current = stats.pulse;

  if (collapsed) {
    return (
      <div className="sdk-widget sdk-widget-collapsed">
        <button
          className="sdk-widget-icon"
          type="button"
          onClick={() => setCollapsed(false)}
        >
          <span className="sdk-widget-dot" />
          <span className="sdk-widget-mini">SDK</span>
        </button>
      </div>
    );
  }

  return (
    <div className="sdk-widget">
      <div className="sdk-widget-card">
        <div className="sdk-widget-header">
          <div className="sdk-widget-title">
            <span className="sdk-widget-dot" />
            SDK Status
          </div>
          <div className="sdk-widget-meta">v{VERSION}</div>
          <button className="sdk-widget-min" type="button" onClick={() => setCollapsed(true)}>
            _
          </button>
        </div>

        <div className="sdk-widget-body">
          <div className="sdk-widget-row">
            <span>Device ID</span>
            <strong>{stats.deviceId}</strong>
          </div>
          <div className="sdk-widget-row">
            <span>Session ID</span>
            <strong>{stats.sessionId}</strong>
          </div>
          <div className="sdk-widget-row">
            <span>Username</span>
            <strong>{stats.username}</strong>
          </div>
          <div className="sdk-widget-row">
            <span>Pulse</span>
            <strong>{stats.pulse}</strong>
          </div>
          <div className="sdk-widget-row">
            <span>Pulse delta</span>
            <strong>{pulseDelta}</strong>
          </div>
          <div className="sdk-widget-row">
            <span>Keyboard events</span>
            <strong>{stats.keyboard}</strong>
          </div>
          <div className="sdk-widget-row">
            <span>Mouse gestures (5s)</span>
            <strong>{stats.mouse}</strong>
          </div>
          <div className="sdk-widget-row">
            <span>Sensors</span>
            <strong>{stats.sensors}</strong>
          </div>
          <div className="sdk-widget-row">
            <span>Total buffered</span>
            <strong>{stats.total}</strong>
          </div>
          <div className="sdk-widget-row">
            <span>Fingerprint</span>
            <strong>{stats.fingerprint}</strong>
          </div>
        </div>

        {events.length ? (
          <div className="sdk-widget-events">
            <div className="sdk-widget-events-title">Event log</div>
            <div className="sdk-widget-events-list">
              {events.map((entry) => (
                <div
                  key={entry.id}
                  className={`sdk-widget-event${entry.tone ? ` is-${entry.tone}` : ""}`}
                >
                  <div className="sdk-widget-event-meta">
                    <span className="sdk-widget-event-time">{formatEventTime(entry.ts)}</span>
                    <span className="sdk-widget-event-label">{entry.label}</span>
                  </div>
                  {entry.detail ? (
                    <div className="sdk-widget-event-detail">{entry.detail}</div>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <div className="sdk-widget-footer">
          <span>Last payload</span>
          <strong>{stats.lastPayloadAt}</strong>
        </div>
      </div>
    </div>
  );
}
