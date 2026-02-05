"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { getSdk } from "../lib/kbio";

type LabDevice = {
  fingerprint_id?: string;
  signals?: Record<string, unknown>;
  missing_signals?: Array<{ name: string; reason: string }>;
};

type LabState = {
  keyboard: Array<{ dwell: number; flight: number }>;
  gestures: any[];
  gesturePoints: Array<{ x: number; y: number; pressure: number }>;
  device: LabDevice | null;
};

const EMPTY_STATE: LabState = {
  keyboard: [],
  gestures: [],
  gesturePoints: [],
  device: null
};

export default function SignalLab() {
  const [stats, setStats] = useState<LabState>(EMPTY_STATE);
  const keystrokeCanvasRef = useRef<HTMLCanvasElement>(null);
  const gestureCanvasRef = useRef<HTMLCanvasElement>(null);
  const keyboardProfileRef = useRef<HTMLCanvasElement>(null);
  const mouseProfileRef = useRef<HTMLCanvasElement>(null);
  const streamCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const sdk = getSdk();
    const interval = window.setInterval(() => {
      if (!sdk.getLabSnapshot) return;
      const snapshot = sdk.getLabSnapshot();
      setStats({
        keyboard: snapshot.keyboard_events || [],
        gestures: snapshot.gestures || [],
        gesturePoints: snapshot.gesture_points || [],
        device: snapshot.device || null
      });
    }, 120);

    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const canvas = keystrokeCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const keys = stats.keyboard.slice(-30);
    if (!keys.length) return;
    const barWidth = canvas.width / 30;
    keys.forEach((key, i) => {
      const dwellHeight = Math.min((key.dwell || 0) / 2, 80);
      const flightHeight = Math.min((key.flight || 0) / 3, 60);
      ctx.fillStyle = "#35d0ba";
      ctx.fillRect(i * barWidth + 2, 100 - dwellHeight, barWidth - 4, dwellHeight);
      ctx.fillStyle = "#ff7a18";
      ctx.fillRect(i * barWidth + 2, 100, barWidth - 4, flightHeight);
    });
  }, [stats.keyboard]);

  useEffect(() => {
    const canvas = gestureCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Grid
    ctx.strokeStyle = "rgba(255,255,255,0.05)";
    ctx.lineWidth = 1;
    for (let i = 0; i < 10; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * 50, 0);
      ctx.lineTo(i * 50, canvas.height);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * 30);
      ctx.lineTo(canvas.width, i * 30);
      ctx.stroke();
    }

    const buffer = stats.gesturePoints;
    if (!buffer.length) return;
    ctx.beginPath();
    ctx.strokeStyle = "#8b5cf6";
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    buffer.forEach((point, i) => {
      const x = point.x % canvas.width;
      const y = point.y % canvas.height;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    buffer.forEach((point) => {
      const x = point.x % canvas.width;
      const y = point.y % canvas.height;
      ctx.beginPath();
      ctx.fillStyle = `rgba(139, 92, 246, ${point.pressure || 0.5})`;
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    });
  }, [stats.gesturePoints]);

  const clamp = (value: number, min: number, max: number) =>
    Math.max(min, Math.min(max, value));
  const normalize = (value: number, min: number, max: number) => {
    if (max <= min) return 0;
    return clamp((value - min) / (max - min), 0, 1);
  };
  const averageNumber = (arr: number[]) =>
    arr.length ? arr.reduce((acc, value) => acc + value, 0) / arr.length : 0;
  const stddevNumber = (arr: number[]) => {
    if (arr.length < 2) return 0;
    const mean = averageNumber(arr);
    const variance = averageNumber(arr.map((value) => (value - mean) ** 2));
    return Math.sqrt(variance);
  };

  const drawRadar = (
    canvas: HTMLCanvasElement | null,
    values: number[],
    accent: string
  ) => {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const size = Math.min(canvas.width, canvas.height);
    const center = size / 2;
    const radius = center - 20;
    const count = values.length;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.lineWidth = 1;
    for (let ring = 1; ring <= 4; ring += 1) {
      const r = (radius * ring) / 4;
      ctx.beginPath();
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count - Math.PI / 2;
        const x = center + Math.cos(angle) * r;
        const y = center + Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
    }

    ctx.strokeStyle = "rgba(255,255,255,0.2)";
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(center, center);
      ctx.lineTo(center + Math.cos(angle) * radius, center + Math.sin(angle) * radius);
      ctx.stroke();
    }

    ctx.beginPath();
    values.forEach((value, i) => {
      const angle = (Math.PI * 2 * i) / count - Math.PI / 2;
      const r = radius * clamp(value, 0.02, 1);
      const x = center + Math.cos(angle) * r;
      const y = center + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = `${accent}33`;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.fill();
    ctx.stroke();
  };

  const lastGesture = stats.gestures[stats.gestures.length - 1];

  const average = (arr: Array<{ dwell: number; flight: number }>, key: "dwell" | "flight") => {
    if (!arr.length) return 0;
    const total = arr.reduce((acc, item) => acc + (item[key] || 0), 0);
    return total / arr.length;
  };

  const dwellValues = stats.keyboard.map((item) => item.dwell || 0);
  const flightValues = stats.keyboard.map((item) => item.flight || 0);
  const avgDwell = Math.round(average(stats.keyboard, "dwell"));
  const avgFlight = Math.round(average(stats.keyboard, "flight"));
  const dwellStd = stddevNumber(dwellValues);
  const flightStd = stddevNumber(flightValues);
  const wpm = useMemo(() => {
    const total = avgDwell + avgFlight;
    return total > 0 ? Math.round(60000 / total) : 0;
  }, [avgDwell, avgFlight]);

  const stabilityScore = clamp(
    1 - (dwellStd + flightStd) / Math.max(1, avgDwell + avgFlight),
    0,
    1
  );
  const consistencyScore = clamp(
    1 - Math.abs(avgDwell - avgFlight) / Math.max(1, avgDwell + avgFlight),
    0,
    1
  );

  const deviceSignals = (stats.device?.signals || {}) as Record<string, any>;
  const screen = deviceSignals.screen || {};
  const hardware = deviceSignals.hardware || {};
  const navigatorSignals = deviceSignals.navigator || {};
  const webgl = deviceSignals.webgl || {};
  const hardwareCpu = hardware.cpu || {};
  const hardwareMemory = hardware.memory || {};
  const hardwareDisplay = hardware.display || {};
  const hardwareScreen = hardwareDisplay.screen || {};

  const isEmptyValue = (value: unknown) => {
    if (value === null || value === undefined) return true;
    if (typeof value === "number") return !Number.isFinite(value);
    if (typeof value === "string") return value.trim().length === 0;
    return false;
  };

  const formatValue = (value: unknown) => {
    if (isEmptyValue(value)) return null;
    if (typeof value === "boolean") return value ? "✓" : "✗";
    if (typeof value === "number") return String(value);
    if (typeof value === "string") return value;
    return null;
  };

  const hardwareRows = [
    { label: "CPU cores", value: formatValue(hardwareCpu.hardware_concurrency) },
    {
      label: "Memory",
      value: hardwareMemory.device_memory_gb ? `${hardwareMemory.device_memory_gb} GB` : null
    },
    {
      label: "Screen",
      value:
        hardwareScreen.width && hardwareScreen.height
          ? `${hardwareScreen.width}×${hardwareScreen.height}`
          : null
    },
    {
      label: "Pixel ratio",
      value: formatValue(hardwareScreen.pixel_ratio ?? screen.pixel_ratio)
    }
  ].filter((row) => row.value !== null);

  const browserRows = [
    { label: "Platform", value: formatValue(navigatorSignals.platform) },
    { label: "Language", value: formatValue(navigatorSignals.language) },
    {
      label: "Cookies",
      value:
        typeof navigatorSignals.cookies_enabled === "boolean"
          ? formatValue(navigatorSignals.cookies_enabled)
          : null
    },
    { label: "WebGL", value: formatValue(webgl.renderer) }
  ].filter((row) => row.value !== null);

  const gestureValues = stats.gestures.slice(-20);
  const avgVelocity = averageNumber(gestureValues.map((item) => item[4] || 0));
  const peakVelocity = averageNumber(gestureValues.map((item) => item[5] || 0));
  const curvature = averageNumber(gestureValues.map((item) => item[8] || 0));
  const tremor = averageNumber(gestureValues.map((item) => item[9] || 0));
  const jerk = averageNumber(gestureValues.map((item) => item[7] || 0));
  const overshoot = averageNumber(gestureValues.map((item) => item[10] || 0));

  const deviceFamilies = [
    "screen",
    "hardware",
    "navigator",
    "timezone",
    "network",
    "storage",
    "battery",
    "webgl",
    "display_preferences",
    "capabilities"
  ];
  const deviceCoverageCount = deviceFamilies.filter((key) => deviceSignals[key]).length;
  const deviceCoverage = Math.round((deviceCoverageCount / deviceFamilies.length) * 100);
  const deviceFingerprint = stats.device?.fingerprint_id
    ? `${stats.device.fingerprint_id.slice(0, 12)}...`
    : "N/A";
  const deviceMissingCount = stats.device?.missing_signals?.length || 0;

  const keyboardProfileValues = [
    normalize(avgDwell, 20, 180),
    normalize(avgFlight, 20, 220),
    stabilityScore,
    consistencyScore,
    normalize(wpm, 20, 120)
  ];

  const mouseProfileValues = [
    normalize(avgVelocity, 0.1, 3.5),
    normalize(peakVelocity, 0.3, 6),
    clamp(1 - normalize(curvature, 1, 3.5), 0, 1),
    clamp(1 - normalize(tremor, 0, 0.35), 0, 1),
    clamp(1 - normalize(overshoot, 0, 1), 0, 1)
  ];

  const keyboardEnergy = Math.round(
    averageNumber(stats.keyboard.slice(-20).map((item) => normalize(item.dwell, 20, 180))) * 100
  );
  const mouseEnergy = Math.round(
    averageNumber(stats.gestures.slice(-20).map((item) => normalize(item[4] || 0, 0.1, 3.5))) * 100
  );
  const combinedEnergy = Math.round((keyboardEnergy + mouseEnergy) / 2);
  const coverageStyle = { "--coverage": `${deviceCoverage}` } as CSSProperties;

  useEffect(() => {
    drawRadar(keyboardProfileRef.current, keyboardProfileValues, "#35d0ba");
  }, [avgDwell, avgFlight, stabilityScore, consistencyScore, wpm]);

  useEffect(() => {
    drawRadar(mouseProfileRef.current, mouseProfileValues, "#8b5cf6");
  }, [avgVelocity, peakVelocity, curvature, tremor, overshoot]);

  useEffect(() => {
    const canvas = streamCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const keyboardSeries = stats.keyboard.slice(-30).map((item) => normalize(item.dwell, 20, 180));
    const mouseSeries = stats.gestures
      .slice(-30)
      .map((item) => normalize(item[4] || 0, 0.1, 3.5));
    const series = [...keyboardSeries, ...mouseSeries];
    while (series.length < 60) series.unshift(0);

    const width = canvas.width;
    const height = canvas.height;
    const step = width / (series.length - 1);

    ctx.strokeStyle = "#35d0ba";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    series.forEach((value, index) => {
      const x = index * step;
      const y = height - value * (height - 20) - 10;
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, "rgba(53, 208, 186, 0.35)");
    gradient.addColorStop(1, "rgba(53, 208, 186, 0)");
    ctx.fillStyle = gradient;
    ctx.fill();

    ctx.strokeStyle = "#8b5cf6";
    ctx.lineWidth = 2;
    ctx.beginPath();
    series.forEach((value, index) => {
      const x = index * step;
      const y = height - value * (height - 20) - 10;
      const offset = Math.sin(index * 0.4) * 6;
      if (index === 0) ctx.moveTo(x, y + offset);
      else ctx.lineTo(x, y + offset);
    });
    ctx.stroke();
  }, [stats.keyboard, stats.gestures]);

  return (
    <div className="lab-shell">
      <div className="lab-hero">
        <div className="lab-hero-text">
          <span className="badge">Biometric Science Lab</span>
          <h2>Your Digital DNA, live.</h2>
          <p>
            Transparency mode: watch keyboard rhythm, gesture physics, and device signals in real
            time. No typed content is captured, only timing and movement tuples.
          </p>
        </div>
        <div className="signal-stack">
          <div className="signal-card">
            <strong>Keyboard tuples</strong>
            <span>Timing + biomechanics only</span>
          </div>
          <div className="signal-card">
            <strong>Mouse gestures</strong>
            <span>Velocity, curvature, tremor</span>
          </div>
          <div className="signal-card">
            <strong>Device signals</strong>
            <span>Hardware + software probes</span>
          </div>
        </div>
      </div>

      <div className="lab-panel">
        <div className="lab-panel-head">
          <div>
            <h3>Live Signal Stream</h3>
            <p>Mesmerizing energy band from keyboard + mouse signals.</p>
          </div>
          <div className="lab-metric">
            <strong>{combinedEnergy}%</strong>
            <span>Signal energy</span>
          </div>
        </div>
        <div className="lab-panel-body">
          <div className="lab-stream">
            <canvas ref={streamCanvasRef} width={800} height={220} />
            <div className="lab-stream-overlay">
              <span>Keyboard rhythm</span>
              <span>Mouse velocity</span>
            </div>
          </div>
          <div className="lab-stream-stats">
            <div className="lab-metric-card">
              <strong>{keyboardEnergy}%</strong>
              <span>Keyboard energy</span>
            </div>
            <div className="lab-metric-card">
              <strong>{mouseEnergy}%</strong>
              <span>Mouse energy</span>
            </div>
            <div className="lab-metric-card">
              <strong>{Math.round(stabilityScore * 100)}%</strong>
              <span>Rhythm stability</span>
            </div>
          </div>
        </div>
      </div>

      <div className="lab-panel">
        <div className="lab-panel-head">
          <div>
            <h3>⌨️ Keystroke Dynamics</h3>
            <p>Live timing waterfall (dwell + flight).</p>
          </div>
          <div className="lab-metric">
            <strong>{stats.keyboard.length}</strong>
            <span>Keystrokes</span>
          </div>
        </div>
        <div className="lab-panel-body">
          <input
            type="text"
            placeholder="Type here to see rhythm patterns..."
            className="lab-input"
          />
          <div className="lab-grid">
            <div className="lab-canvas">
              <canvas ref={keystrokeCanvasRef} width={500} height={160} />
              <div className="lab-legend">
                <span>← Older</span>
                <span className="lab-dot lab-dot-teal">Dwell</span>
                <span className="lab-dot lab-dot-orange">Flight</span>
                <span>Newer →</span>
              </div>
            </div>
            <div className="lab-metrics">
              <div className="lab-metric-card">
                <strong>{avgDwell}</strong>
                <span>Avg dwell (ms)</span>
              </div>
              <div className="lab-metric-card">
                <strong>{avgFlight}</strong>
                <span>Avg flight (ms)</span>
              </div>
              <div className="lab-metric-card lab-metric-wide">
                <strong>{wpm} WPM</strong>
                <span>Estimated speed</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="lab-panel">
        <div className="lab-panel-head">
          <div>
            <h3>🖱️ Kinetic Motion</h3>
            <p>Gesture tracing (no raw coordinates stored).</p>
          </div>
          <div className="lab-metric">
            <strong>{stats.gestures.length}</strong>
            <span>Gestures</span>
          </div>
        </div>
        <div className="lab-panel-body">
          <div className="lab-grid">
            <div className="lab-canvas lab-canvas-tall">
              <canvas ref={gestureCanvasRef} width={500} height={300} />
              <div className="lab-canvas-overlay">Move your mouse here</div>
            </div>
            <div className="lab-metrics">
              {lastGesture ? (
                <>
                  <div className="lab-metric-card">
                    <strong>{lastGesture[1]} ms</strong>
                    <span>Duration</span>
                  </div>
                  <div className="lab-metric-card">
                    <strong>{Math.round(lastGesture[2])}</strong>
                    <span>Path length</span>
                  </div>
                  <div className="lab-metric-card">
                    <strong>{lastGesture[4]?.toFixed(2)}</strong>
                    <span>Avg velocity</span>
                  </div>
                  <div className="lab-metric-card">
                    <strong>{lastGesture[5]?.toFixed(2)}</strong>
                    <span>Peak velocity</span>
                  </div>
                  <div className="lab-metric-card">
                    <strong>{lastGesture[8]?.toFixed(2)}</strong>
                    <span>Curvature</span>
                  </div>
                  <div className="lab-metric-card">
                    <strong>{lastGesture[9]?.toFixed(3)}</strong>
                    <span>Tremor</span>
                  </div>
                </>
              ) : (
                <div className="lab-metric-card lab-metric-wide">
                  <strong>No gesture yet</strong>
                  <span>Move your mouse to capture data</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="lab-panel">
        <div className="lab-panel-head">
          <div>
            <h3>💻 Device DNA</h3>
            <p>Hardware + software signals used for device fingerprinting.</p>
          </div>
        </div>
        <div className="lab-panel-body">
          <div className="lab-device-grid">
            <div className="lab-device-card">
              <h4>Hardware</h4>
              {hardwareRows.length ? (
                hardwareRows.map((row) => (
                  <div key={row.label} className="lab-device-row">
                    <span>{row.label}</span>
                    <strong>{row.value}</strong>
                  </div>
                ))
              ) : (
                <div className="lab-device-row">
                  <span>Hardware</span>
                  <strong>Unavailable</strong>
                </div>
              )}
            </div>
            <div className="lab-device-card">
              <h4>Browser</h4>
              {browserRows.length ? (
                browserRows.map((row) => (
                  <div key={row.label} className="lab-device-row">
                    <span>{row.label}</span>
                    <strong>{row.value}</strong>
                  </div>
                ))
              ) : (
                <div className="lab-device-row">
                  <span>Browser</span>
                  <strong>Unavailable</strong>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="lab-panel">
        <div className="lab-panel-head">
          <div>
            <h3>Signal Profiles</h3>
            <p>Visual fingerprints for keyboard, mouse, and device identity.</p>
          </div>
        </div>
        <div className="lab-panel-body">
          <div className="lab-profile-grid">
            <div className="lab-profile-card">
              <div>
                <h4>Keyboard Profile</h4>
                <p>Tempo, stability, and cadence signature.</p>
              </div>
              <canvas ref={keyboardProfileRef} width={220} height={220} className="lab-profile-canvas" />
              <div className="lab-profile-metrics">
                <span className="lab-profile-pill" data-tone="teal">
                  Avg dwell: {avgDwell} ms
                </span>
                <span className="lab-profile-pill" data-tone="teal">
                  Avg flight: {avgFlight} ms
                </span>
                <span className="lab-profile-pill" data-tone="teal">
                  Stability: {Math.round(stabilityScore * 100)}%
                </span>
                <span className="lab-profile-pill" data-tone="teal">
                  Tempo: {wpm} WPM
                </span>
              </div>
            </div>
            <div className="lab-profile-card">
              <div>
                <h4>Mouse Profile</h4>
                <p>Velocity, precision, and tremor signature.</p>
              </div>
              <canvas ref={mouseProfileRef} width={220} height={220} className="lab-profile-canvas" />
              <div className="lab-profile-metrics">
                <span className="lab-profile-pill" data-tone="violet">
                  Avg velocity: {avgVelocity.toFixed(2)}
                </span>
                <span className="lab-profile-pill" data-tone="violet">
                  Peak velocity: {peakVelocity.toFixed(2)}
                </span>
                <span className="lab-profile-pill" data-tone="violet">
                  Tremor: {tremor.toFixed(3)}
                </span>
                <span className="lab-profile-pill" data-tone="violet">
                  Curvature: {curvature.toFixed(2)}
                </span>
              </div>
            </div>
            <div className="lab-profile-card">
              <div>
                <h4>Device Profile</h4>
                <p>Signal coverage + fingerprint marker.</p>
              </div>
              <div className="lab-profile-device">
                <div className="lab-ring" style={coverageStyle}>
                  <strong>{deviceCoverage}%</strong>
                  <span>coverage</span>
                </div>
                <div className="lab-profile-metrics">
                  <span className="lab-profile-pill" data-tone="amber">
                    Fingerprint: {deviceFingerprint}
                  </span>
                  <span className="lab-profile-pill" data-tone="amber">
                    Missing signals: {deviceMissingCount}
                  </span>
                  <span className="lab-profile-pill" data-tone="amber">
                    Families: {deviceCoverageCount}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="lab-panel lab-panel-slim">
        <div className="lab-panel-head">
          <div>
            <h3>Data transparency</h3>
            <p>Exact tuple schemas from the KBio docs.</p>
          </div>
        </div>
        <div className="lab-panel-body lab-schema-grid">
          <div className="lab-schema-card">
            <h4>Keyboard event tuple</h4>
            <code>
              [zone_id, zone_type, key_class, ts_origin_ms, ts_keydown_ms, ts_keyup_ms, pressure,
              input_source, flags]
            </code>
          </div>
          <div className="lab-schema-card">
            <h4>Mouse gesture tuple</h4>
            <code>
              [origin_ts_ms, duration_ms, path_length_px, displacement_px, avg_velocity, peak_velocity,
              peak_accel, jerk_energy, curvature_ratio, tremor, overshoot, click_type, scroll_delta,
              trusted]
            </code>
          </div>
        </div>
      </div>
    </div>
  );
}
