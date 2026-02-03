"use client";

import { useEffect } from "react";
import { getSdk } from "../lib/kbio";

type BufferedPulse = {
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
};

type BufferedDecision = {
  pulseKey: string;
  timestamp: string;
  response?: Record<string, unknown>;
  status: "ready" | "error" | "missing_user";
};

type KbioBuffer = {
  pulses: BufferedPulse[];
  decisions: Record<string, BufferedDecision>;
};

const getBuffer = () => {
  const win = window as unknown as { __kbioBuffer?: KbioBuffer };
  if (!win.__kbioBuffer) {
    win.__kbioBuffer = { pulses: [], decisions: {} };
  }
  return win.__kbioBuffer;
};

const upsertPulse = (entry: BufferedPulse) => {
  const buffer = getBuffer();
  const existingIndex = buffer.pulses.findIndex((item) => item.pulseKey === entry.pulseKey);
  if (existingIndex >= 0) {
    buffer.pulses[existingIndex] = entry;
  } else {
    buffer.pulses.unshift(entry);
  }
  buffer.pulses = buffer.pulses.slice(0, 50);
};

const upsertDecision = (entry: BufferedDecision) => {
  const buffer = getBuffer();
  buffer.decisions[entry.pulseKey] = entry;
};

export default function SdkBootstrap() {
  useEffect(() => {
    const sdk = getSdk();
    (window as unknown as { kbio?: unknown }).kbio = sdk;
    const debugEnabled = Boolean(sdk.config?.debug);
    let unsubscribe: (() => void) | null = null;

    unsubscribe = sdk.on((event) => {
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
        upsertPulse({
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
          payload
        });
        if (debugEnabled && payload.mode === "single_event") {
          console.info("[KBio Demo] Critical event", {
            name: event.name,
            action: payload.action,
            timestamp: event.timestamp,
            mode: payload.mode,
            session_id: payload.session_id,
            session_pulse: payload.session_pulse
          });
        }
        return;
      }

      if (event.type === "decision") {
        const payload = event.payload as Record<string, unknown>;
        const sessionId = String(payload.session_id || "");
        const sessionPulse = Number(payload.session_pulse || 0);
        const pulseKey = `${sessionId}:${sessionPulse}`;
        if (event.name === "decision_received") {
          upsertDecision({
            pulseKey,
            timestamp: event.timestamp,
            response: payload.response as Record<string, unknown> | undefined,
            status: "ready"
          });
          return;
        }
        if (event.name === "decision_skipped") {
          upsertDecision({
            pulseKey,
            timestamp: event.timestamp,
            status: "missing_user"
          });
          return;
        }
        if (event.name === "decision_failed") {
          upsertDecision({
            pulseKey,
            timestamp: event.timestamp,
            status: "error"
          });
        }
      }
    });

    if (debugEnabled) {
      sdk.ready.then(() => {
        console.info("[KBio Demo] SDK ready", {
          session_id: (sdk.getIdentity() as { session_id?: string }).session_id,
          device_id: (sdk.getIdentity() as { device_id?: string }).device_id
        });
      });
    }

    const bootstrapIdentity = async () => {
      const userId = window.localStorage.getItem("kbio_user_id");
      const userUuid = window.localStorage.getItem("kbio_user_uuid");
      if (!userId && !userUuid) return;
      const userIdNum = userId ? Number(userId) : Number.NaN;
      const username = window.localStorage.getItem("kbio_username") || "";
      sdk.identify({
        user_id: userId ? (Number.isFinite(userIdNum) ? userIdNum : userId) : undefined,
        user_uuid: userUuid || undefined,
        user_handle: username || undefined
      });
    };

    void bootstrapIdentity();

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  return null;
}
