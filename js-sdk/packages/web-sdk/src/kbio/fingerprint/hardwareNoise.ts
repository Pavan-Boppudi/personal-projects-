import { perfNow, sleepMs, toPlainArray } from "./utils";

export async function collectClockDrift(opts: { duration_ms: number; sample_interval_ms: number }): Promise<Record<string, unknown>> {
  const samples: Array<{ t_ms: number; perf_ms: number; wall_ms: number; drift_ms: number }> = [];
  const startWall = Date.now();
  const startPerf = perfNow();
  const deadline = startPerf + opts.duration_ms;

  let lastPerf = startPerf;
  while (perfNow() < deadline) {
    await sleepMs(opts.sample_interval_ms);
    const wall = Date.now();
    const perf = perfNow();
    const expected = startPerf + (wall - startWall);
    const drift = perf - expected;
    samples.push({ t_ms: wall - startWall, perf_ms: perf - startPerf, wall_ms: wall - startWall, drift_ms: drift });
    lastPerf = perf;
  }

  const driftStats = computeDriftStats(samples);
  return { samples, ...driftStats, sample_interval_ms: opts.sample_interval_ms };
}

function computeDriftStats(samples: Array<{ t_ms: number; drift_ms: number }>): Record<string, unknown> {
  if (!samples.length) return {};
  const n = samples.length;
  let sumT = 0;
  let sumD = 0;
  let sumTT = 0;
  let sumTD = 0;
  for (const s of samples) {
    sumT += s.t_ms;
    sumD += s.drift_ms;
    sumTT += s.t_ms * s.t_ms;
    sumTD += s.t_ms * s.drift_ms;
  }
  const denom = n * sumTT - sumT * sumT;
  const slope = denom !== 0 ? (n * sumTD - sumT * sumD) / denom : 0;
  const ppm = slope * 1000; // ms drift per ms -> ppm
  const mean = sumD / n;
  let variance = 0;
  for (const s of samples) variance += (s.drift_ms - mean) ** 2;
  variance /= n;
  return { drift_ppm: ppm, jitter_ms: Math.sqrt(variance) };
}

export async function collectPixelImperfections(opts: { width: number; height: number; grid: number; chunk_ms: number }): Promise<Record<string, unknown>> {
  if (typeof document === "undefined") throw new Error("no_document");
  if (typeof (globalThis as any).CanvasRenderingContext2D === "undefined") throw new Error("no_canvas_2d");

  const canvas = document.createElement("canvas");
  const width = Math.max(10, Math.min(opts.width, 512));
  const height = Math.max(10, Math.min(opts.height, 512));
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no_canvas_2d");

  const grid = Math.max(4, Math.min(opts.grid, 64));
  const stepX = Math.max(1, Math.floor(width / grid));
  const stepY = Math.max(1, Math.floor(height / grid));
  const anomalies: Array<{ x: number; y: number; expected: string; actual: string }> = [];

  const colors = [
    { name: "red", value: "#ff0000" },
    { name: "green", value: "#00ff00" },
    { name: "blue", value: "#0000ff" },
    { name: "white", value: "#ffffff" },
    { name: "black", value: "#000000" }
  ];

  const start = perfNow();
  for (let ci = 0; ci < colors.length; ci += 1) {
    ctx.fillStyle = colors[ci].value;
    ctx.fillRect(0, 0, width, height);

    for (let y = 0; y < height; y += stepY) {
      for (let x = 0; x < width; x += stepX) {
        const data = ctx.getImageData(x, y, 1, 1).data;
        const actual = `${data[0]},${data[1]},${data[2]}`;
        const expected = colors[ci].name;
        if (!matchesColor(colors[ci].name, data)) {
          anomalies.push({ x, y, expected, actual });
        }
      }
      if (opts.chunk_ms > 0 && perfNow() - start > opts.chunk_ms) {
        await sleepMs(0);
      }
    }
  }

  return { simulated_scan: true, grid, anomalies, duration_ms: Math.max(0, Math.floor(perfNow() - start)) };
}

function matchesColor(name: string, data: Uint8ClampedArray): boolean {
  const [r, g, b] = data;
  if (name === "red") return r > 200 && g < 50 && b < 50;
  if (name === "green") return g > 200 && r < 50 && b < 50;
  if (name === "blue") return b > 200 && r < 50 && g < 50;
  if (name === "white") return r > 200 && g > 200 && b > 200;
  if (name === "black") return r < 50 && g < 50 && b < 50;
  return false;
}

export async function collectAudioNoiseFloor(opts: { samples: number; interval_ms: number; allow_input: boolean }): Promise<Record<string, unknown>> {
  if (!opts.allow_input) throw new Error("audio_input_not_allowed");
  if (typeof navigator === "undefined" || !(navigator as any).mediaDevices?.getUserMedia) throw new Error("no_user_media");

  const stream = await (navigator as any).mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  const AudioCtx = (globalThis as any).AudioContext || (globalThis as any).webkitAudioContext;
  if (!AudioCtx) throw new Error("no_audio_context");
  const ctx = new AudioCtx();
  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 2048;
  source.connect(analyser);

  const data = new Float32Array(analyser.fftSize);
  const snapshots: number[] = [];

  for (let i = 0; i < opts.samples; i += 1) {
    analyser.getFloatTimeDomainData(data);
    let sum = 0;
    for (let j = 0; j < data.length; j += 1) sum += data[j] * data[j];
    const rms = Math.sqrt(sum / data.length);
    snapshots.push(Number(rms.toFixed(6)));
    await sleepMs(opts.interval_ms);
  }

  try {
    stream.getTracks().forEach((t: MediaStreamTrack) => t.stop());
  } catch {
    // ignore
  }

  try {
    await ctx.close();
  } catch {
    // ignore
  }

  return { snapshots, snapshot_count: snapshots.length, sample_interval_ms: opts.interval_ms };
}
