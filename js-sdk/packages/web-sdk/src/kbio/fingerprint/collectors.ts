import { buildFontList, DOCUMENT_FEATURES, FEATURE_PREFIXES, NAVIGATOR_FEATURES, SCREEN_FEATURES, WINDOW_FEATURES } from "./lists";
import { checksum32, perfNow, toPlainArray, truncateString } from "./utils";

export function collectScreenHardwareSignals(): {
  screen: Record<string, unknown>;
  hardware: Record<string, unknown>;
  media_devices?: Record<string, unknown>;
  subpixel?: Record<string, unknown>;
} {
  const screenSignals: Record<string, unknown> = {};
  const hardwareSignals: Record<string, unknown> = {};
  const mediaSignals: Record<string, unknown> = {};

  if (typeof screen !== "undefined") {
    screenSignals.width = (screen as any).width;
    screenSignals.height = (screen as any).height;
    screenSignals.avail_width = (screen as any).availWidth;
    screenSignals.avail_height = (screen as any).availHeight;
    screenSignals.color_depth = (screen as any).colorDepth;
    screenSignals.pixel_depth = (screen as any).pixelDepth;
    screenSignals.orientation = (screen as any).orientation?.type;
  }
  if (typeof devicePixelRatio === "number") screenSignals.device_pixel_ratio = devicePixelRatio;

  if (typeof navigator !== "undefined") {
    hardwareSignals.hardware_concurrency = (navigator as any).hardwareConcurrency;
    hardwareSignals.device_memory_gb = (navigator as any).deviceMemory;
    hardwareSignals.max_touch_points = (navigator as any).maxTouchPoints;
  }

  if (typeof navigator !== "undefined" && (navigator as any).mediaDevices?.enumerateDevices) {
    // Do not collect labels or deviceIds.
    // Count by kind + presence of labels (privacy-preserving).
    void 0;
  }

  return {
    screen: screenSignals,
    hardware: hardwareSignals,
    media_devices: mediaSignals,
    subpixel: collectSubpixelSignals()
  };
}

async function enumerateMediaDevices(): Promise<Record<string, unknown>> {
  try {
    if (typeof navigator === "undefined") return {};
    const md = (navigator as any).mediaDevices;
    if (!md?.enumerateDevices) return {};
    const devices = await md.enumerateDevices();
    const counts: Record<string, number> = {};
    let labelsPresent = 0;
    for (const d of devices) {
      const kind = typeof d.kind === "string" ? d.kind : "unknown";
      counts[kind] = (counts[kind] ?? 0) + 1;
      if (typeof d.label === "string" && d.label.length > 0) labelsPresent += 1;
    }
    return { counts, labels_present: labelsPresent };
  } catch {
    return {};
  }
}

function collectSubpixelSignals(): Record<string, unknown> {
  try {
    if (typeof document === "undefined") return {};
    const canvas = document.createElement("canvas");
    canvas.width = 40;
    canvas.height = 20;
    const ctx = canvas.getContext("2d");
    if (!ctx) return {};
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#fff";
    ctx.font = "12px Arial";
    ctx.fillText("mmm", 1, 12);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const sample = toPlainArray(data, 120);
    return { sample, checksum: checksum32(sample) };
  } catch {
    return {};
  }
}

export async function collectCanvasSignals(opts: {
  max_pixels: number;
  glyph_pixels: number;
  poison_runs: number;
  max_data_url_len: number;
}): Promise<Record<string, unknown>> {
  if (typeof document === "undefined") throw new Error("no_document");
  if (typeof (globalThis as any).CanvasRenderingContext2D === "undefined") throw new Error("no_canvas_2d");

  const dpr = typeof devicePixelRatio === "number" && devicePixelRatio > 0 ? devicePixelRatio : 1;
  const canvas = document.createElement("canvas");
  canvas.width = Math.floor(300 * dpr);
  canvas.height = Math.floor(150 * dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no_canvas_2d");
  ctx.scale(dpr, dpr);

  const renderStart = perfNow();
  drawCanvasScene(ctx);
  const renderDurationMs = Math.max(0, Math.floor(perfNow() - renderStart));

  const opTimings: Record<string, number> = {};
  let dataUrl: string | undefined;
  try {
    const t0 = perfNow();
    dataUrl = truncateString(canvas.toDataURL("image/png"), opts.max_data_url_len);
    opTimings.to_data_url_ms = Math.max(0, Math.floor(perfNow() - t0));
  } catch {
    dataUrl = undefined;
  }

  let pixelData: number[] = [];
  try {
    const t0 = perfNow();
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    pixelData = toPlainArray(data, opts.max_pixels * 4);
    opTimings.image_data_ms = Math.max(0, Math.floor(perfNow() - t0));
  } catch {
    pixelData = [];
  }

  const checksum = pixelData.length ? checksum32(pixelData) : undefined;

  const textMetrics = measureTextMetrics(ctx, "kbio fingerprint test lock");
  const glyphs = collectGlyphSignatures(ctx, opts.glyph_pixels);

  const poison = await detectCanvasPoisoning(opts.poison_runs, () => {
    drawCanvasScene(ctx);
    try {
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      return checksum32(toPlainArray(data, opts.max_pixels * 4));
    } catch {
      return -1;
    }
  });

  return {
    size: { width: canvas.width, height: canvas.height, dpr },
    data_url: dataUrl,
    pixel_data: pixelData,
    pixel_checksum: checksum,
    text_metrics: textMetrics,
    glyph_signatures: glyphs,
    render_time_ms: renderDurationMs,
    operation_timings_ms: opTimings,
    poisoning_detected: poison.detected,
    poisoning_samples: poison.samples
  };
}

function drawCanvasScene(ctx: CanvasRenderingContext2D): void {
  ctx.clearRect(0, 0, 300, 150);
  ctx.fillStyle = "#f60";
  ctx.fillRect(0, 0, 300, 150);
  const gradient = ctx.createLinearGradient(0, 0, 300, 150);
  gradient.addColorStop(0, "#069");
  gradient.addColorStop(1, "#4d0");
  ctx.fillStyle = gradient;
  ctx.fillRect(10, 10, 280, 130);
  ctx.shadowColor = "rgba(0,0,0,0.3)";
  ctx.shadowBlur = 4;
  ctx.shadowOffsetX = 2;
  ctx.shadowOffsetY = 2;
  ctx.beginPath();
  ctx.arc(150, 75, 35, 0, Math.PI * 2);
  ctx.fillStyle = "#fff";
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#111";
  ctx.font = "16px Arial";
  ctx.fillText("kbio fingerprint test lock", 12, 28);
  ctx.font = "12px Courier New";
  ctx.fillText("A1b2C3", 14, 50);
  ctx.strokeStyle = "#222";
  ctx.beginPath();
  ctx.moveTo(20, 120);
  ctx.bezierCurveTo(80, 100, 220, 140, 280, 120);
  ctx.stroke();
}

function measureTextMetrics(ctx: CanvasRenderingContext2D, text: string): Record<string, unknown> {
  try {
    const m = ctx.measureText(text);
    return {
      width: m.width,
      actual_bounding_box_ascent: (m as any).actualBoundingBoxAscent,
      actual_bounding_box_descent: (m as any).actualBoundingBoxDescent,
      font_bounding_box_ascent: (m as any).fontBoundingBoxAscent,
      font_bounding_box_descent: (m as any).fontBoundingBoxDescent
    };
  } catch {
    return {};
  }
}

function collectGlyphSignatures(ctx: CanvasRenderingContext2D, glyphPixels: number): Record<string, number[]> {
  const glyphs = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  const out: Record<string, number[]> = {};
  const glyphCanvas = document.createElement("canvas");
  glyphCanvas.width = 20;
  glyphCanvas.height = 20;
  const gctx = glyphCanvas.getContext("2d");
  if (!gctx) return out;
  gctx.textBaseline = "top";

  for (let i = 0; i < glyphs.length; i += 1) {
    const ch = glyphs[i];
    gctx.clearRect(0, 0, 20, 20);
    gctx.fillStyle = "#000";
    gctx.font = "14px Arial";
    gctx.fillText(ch, 2, 2);
    try {
      const data = gctx.getImageData(0, 0, 20, 20).data;
      out[ch] = toPlainArray(data, glyphPixels * 4);
    } catch {
      out[ch] = [];
    }
  }

  return out;
}

async function detectCanvasPoisoning(runs: number, renderer: () => number): Promise<{ detected: boolean; samples: number[] }> {
  const samples: number[] = [];
  for (let i = 0; i < Math.max(1, runs); i += 1) {
    samples.push(renderer());
  }
  const uniq = new Set(samples.filter((v) => v >= 0));
  return { detected: uniq.size > 1, samples };
}

export async function collectWebglSignals(opts: {
  max_pixels: number;
  max_data_url_len: number;
}): Promise<Record<string, unknown>> {
  if (typeof document === "undefined") throw new Error("no_document");
  if (typeof (globalThis as any).WebGLRenderingContext === "undefined") throw new Error("no_webgl");

  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  let gl = canvas.getContext("webgl2") as WebGL2RenderingContext | null;
  let version = "webgl2";
  if (!gl) {
    gl = (canvas.getContext("webgl") || canvas.getContext("experimental-webgl")) as WebGLRenderingContext | null;
    version = "webgl";
  }
  if (!gl) throw new Error("no_webgl");

  const params = collectWebglParameters(gl);
  const extensions = safeExtensions(gl);
  const gpuInfo = collectWebglGpuInfo(gl);
  const precision = collectWebglPrecision(gl);

  const renderStart = perfNow();
  const renderResult = runWebglRenderTest(gl, canvas, opts.max_pixels, opts.max_data_url_len);
  const renderResult2 = runWebglRenderTest(gl, canvas, opts.max_pixels, 0);
  const poisonDetected =
    typeof (renderResult as any).pixel_checksum === "number" &&
    typeof (renderResult2 as any).pixel_checksum === "number" &&
    (renderResult as any).pixel_checksum !== (renderResult2 as any).pixel_checksum;

  try {
    const lose = gl.getExtension("WEBGL_lose_context") as any;
    if (lose && typeof lose.loseContext === "function") lose.loseContext();
  } catch {
    // ignore
  }
  const renderDurationMs = Math.max(0, Math.floor(perfNow() - renderStart));

  return {
    version,
    gpu: gpuInfo,
    parameters: params,
    extensions,
    precision,
    render: { ...renderResult, render_time_ms: renderDurationMs, poisoning_detected: poisonDetected }
  };
}

function collectWebglGpuInfo(gl: WebGLRenderingContext): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  try {
    out.vendor = gl.getParameter(gl.VENDOR);
    out.renderer = gl.getParameter(gl.RENDERER);
    out.version = gl.getParameter(gl.VERSION);
    out.shading_language_version = gl.getParameter(gl.SHADING_LANGUAGE_VERSION);
  } catch {
    // ignore
  }
  try {
    const ext: any = gl.getExtension("WEBGL_debug_renderer_info");
    if (ext) {
      out.unmasked_vendor = gl.getParameter(ext.UNMASKED_VENDOR_WEBGL);
      out.unmasked_renderer = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
    }
  } catch {
    // ignore
  }
  return out;
}

function collectWebglParameters(gl: WebGLRenderingContext): Record<string, unknown> {
  const keys = [
    "ALIASED_LINE_WIDTH_RANGE",
    "ALIASED_POINT_SIZE_RANGE",
    "MAX_COMBINED_TEXTURE_IMAGE_UNITS",
    "MAX_CUBE_MAP_TEXTURE_SIZE",
    "MAX_FRAGMENT_UNIFORM_VECTORS",
    "MAX_RENDERBUFFER_SIZE",
    "MAX_TEXTURE_IMAGE_UNITS",
    "MAX_TEXTURE_SIZE",
    "MAX_VARYING_VECTORS",
    "MAX_VERTEX_ATTRIBS",
    "MAX_VERTEX_TEXTURE_IMAGE_UNITS",
    "MAX_VERTEX_UNIFORM_VECTORS",
    "MAX_VIEWPORT_DIMS",
    "RED_BITS",
    "GREEN_BITS",
    "BLUE_BITS",
    "ALPHA_BITS",
    "DEPTH_BITS",
    "STENCIL_BITS",
    "SAMPLES",
    "SAMPLE_BUFFERS",
    "SUBPIXEL_BITS",
    "MAX_TEXTURE_MAX_ANISOTROPY_EXT",
    "MAX_DRAW_BUFFERS",
    "MAX_COLOR_ATTACHMENTS",
    "MAX_ELEMENTS_INDICES",
    "MAX_ELEMENTS_VERTICES",
    "MAX_TEXTURE_LOD_BIAS",
    "MAX_FRAGMENT_UNIFORM_COMPONENTS",
    "MAX_VERTEX_UNIFORM_COMPONENTS",
    "MAX_VERTEX_OUTPUT_COMPONENTS",
    "MAX_FRAGMENT_INPUT_COMPONENTS",
    "MAX_3D_TEXTURE_SIZE",
    "MAX_ARRAY_TEXTURE_LAYERS",
    "MAX_CLIENT_WAIT_TIMEOUT_WEBGL",
    "MAX_COMBINED_FRAGMENT_UNIFORM_COMPONENTS",
    "MAX_COMBINED_UNIFORM_BLOCKS",
    "MAX_COMBINED_VERTEX_UNIFORM_COMPONENTS",
    "MAX_DRAW_BUFFERS_WEBGL",
    "MAX_ELEMENT_INDEX",
    "MAX_FRAGMENT_UNIFORM_BLOCKS",
    "MAX_FRAGMENT_INPUT_COMPONENTS",
    "MAX_FRAGMENT_UNIFORM_VECTORS",
    "MAX_PROGRAM_TEXEL_OFFSET",
    "MAX_SAMPLES",
    "MAX_TEXTURE_SIZE",
    "MAX_TRANSFORM_FEEDBACK_SEPARATE_ATTRIBS",
    "MAX_TRANSFORM_FEEDBACK_SEPARATE_COMPONENTS",
    "MAX_UNIFORM_BLOCK_SIZE",
    "MAX_UNIFORM_BUFFER_BINDINGS",
    "MAX_VARYING_COMPONENTS",
    "MAX_VERTEX_OUTPUT_COMPONENTS",
    "MAX_VERTEX_UNIFORM_BLOCKS",
    "MAX_VERTEX_UNIFORM_COMPONENTS",
    "MAX_VARYING_COMPONENTS",
    "MIN_PROGRAM_TEXEL_OFFSET",
    "UNIFORM_BUFFER_OFFSET_ALIGNMENT",
    "MAX_FRAGMENT_UNIFORM_COMPONENTS",
    "MAX_VERTEX_UNIFORM_COMPONENTS",
    "MAX_TEXTURE_IMAGE_UNITS",
    "MAX_COMBINED_TEXTURE_IMAGE_UNITS",
    "MAX_CUBE_MAP_TEXTURE_SIZE",
    "MAX_RENDERBUFFER_SIZE",
    "MAX_VERTEX_ATTRIBS",
    "MAX_VERTEX_UNIFORM_VECTORS",
    "MAX_VARYING_VECTORS",
    "MAX_TEXTURE_SIZE",
    "MAX_VIEWPORT_DIMS",
    "NUM_COMPRESSED_TEXTURE_FORMATS",
    "MAX_SAMPLES_EXT",
    "MAX_TEXTURE_MAX_ANISOTROPY_EXT",
    "MAX_TEXTURE_LOD_BIAS_EXT"
  ];

  const out: Record<string, unknown> = {};
  for (const key of keys) {
    const param = (gl as any)[key];
    if (param === undefined) continue;
    try {
      const value = gl.getParameter(param);
      if (value && typeof value === "object" && "length" in value) {
        out[key.toLowerCase()] = toPlainArray(value as any);
      } else {
        out[key.toLowerCase()] = value;
      }
    } catch {
      // ignore
    }
  }
  return out;
}

function safeExtensions(gl: WebGLRenderingContext): string[] {
  try {
    const exts = gl.getSupportedExtensions() || [];
    return [...exts].sort();
  } catch {
    return [];
  }
}

function collectWebglPrecision(gl: WebGLRenderingContext): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  try {
    const shaderTypes = ["VERTEX_SHADER", "FRAGMENT_SHADER"] as const;
    const precisionTypes = ["LOW_FLOAT", "MEDIUM_FLOAT", "HIGH_FLOAT", "LOW_INT", "MEDIUM_INT", "HIGH_INT"] as const;
    for (const shaderType of shaderTypes) {
      const shader = (gl as any)[shaderType];
      if (!shader) continue;
      const bucket: Record<string, unknown> = {};
      for (const p of precisionTypes) {
        const prec = (gl as any)[p];
        if (!prec) continue;
        const info = gl.getShaderPrecisionFormat(shader, prec);
        if (info) {
          bucket[p.toLowerCase()] = { range_min: info.rangeMin, range_max: info.rangeMax, precision: info.precision };
        }
      }
      out[shaderType.toLowerCase()] = bucket;
    }
  } catch {
    // ignore
  }
  return out;
}

function runWebglRenderTest(gl: WebGLRenderingContext, canvas: HTMLCanvasElement, maxPixels: number, maxDataUrlLen: number): Record<string, unknown> {
  try {
    const vertexSrc = `attribute vec2 pos; void main() { gl_Position = vec4(pos, 0.0, 1.0); }`;
    const fragmentSrc = `precision mediump float; void main() { gl_FragColor = vec4(0.1, 0.4, 0.7, 1.0); }`;

    const v = gl.createShader(gl.VERTEX_SHADER);
    const f = gl.createShader(gl.FRAGMENT_SHADER);
    if (!v || !f) throw new Error("shader_alloc_failed");

    gl.shaderSource(v, vertexSrc);
    gl.compileShader(v);
    gl.shaderSource(f, fragmentSrc);
    gl.compileShader(f);

    const program = gl.createProgram();
    if (!program) throw new Error("program_alloc_failed");
    gl.attachShader(program, v);
    gl.attachShader(program, f);
    gl.linkProgram(program);
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    const loc = gl.getAttribLocation(program, "pos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    const pixels = new Uint8Array(canvas.width * canvas.height * 4);
    gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);

    const pixelData = toPlainArray(pixels, maxPixels * 4);
    let dataUrl: string | undefined;
    try {
      dataUrl = truncateString(canvas.toDataURL("image/png"), maxDataUrlLen);
    } catch {
      dataUrl = undefined;
    }

    return {
      pixel_data: pixelData,
      pixel_checksum: checksum32(pixelData),
      data_url: dataUrl,
      triangle_count: 2
    };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "render_failed" };
  }
}

export async function collectAudioSignals(opts: { max_samples: number; max_fft_bins: number }): Promise<Record<string, unknown>> {
  const Offline = (globalThis as any).OfflineAudioContext;
  const AudioCtx = (globalThis as any).AudioContext || (globalThis as any).webkitAudioContext;
  if (!Offline && !AudioCtx) throw new Error("no_audio_context");

  // Prefer offline to avoid audio playback.
  if (Offline) {
    const ctx = new Offline(1, 2048, 44100);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    gain.gain.value = 0.5;
    osc.type = "triangle";
    osc.frequency.value = 440;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(0);

    const start = perfNow();
    const buffer = await ctx.startRendering();
    const renderTimeMs = Math.max(0, Math.floor(perfNow() - start));
    const data = buffer.getChannelData(0);
    const samples = toPlainArray(data, opts.max_samples);
    const fft = naiveFft(samples, opts.max_fft_bins);

    return {
      samples,
      fft,
      sample_rate: buffer.sampleRate,
      channel_count: buffer.numberOfChannels,
      render_time_ms: renderTimeMs
    };
  }

  // Fallback to live AudioContext.
  const ctx = new AudioCtx();
  try {
    const osc = ctx.createOscillator();
    const analyser = ctx.createAnalyser();
    const gain = ctx.createGain();
    gain.gain.value = 0;
    analyser.fftSize = 2048;
    osc.type = "triangle";
    osc.frequency.value = 440;
    osc.connect(analyser);
    analyser.connect(gain);
    gain.connect(ctx.destination);
    osc.start();

    const freq = new Float32Array(analyser.frequencyBinCount);
    analyser.getFloatFrequencyData(freq);
    const fft = toPlainArray(freq, opts.max_fft_bins);

    const time = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(time);
    const samples = toPlainArray(time, opts.max_samples);

    osc.stop();

    return {
      samples,
      fft,
      sample_rate: ctx.sampleRate,
      channel_count: ctx.destination.maxChannelCount,
      base_latency: (ctx as any).baseLatency,
      output_latency: (ctx as any).outputLatency,
      state: ctx.state
    };
  } finally {
    try {
      await ctx.close();
    } catch {
      // ignore
    }
  }
}

function naiveFft(samples: number[], bins: number): number[] {
  const n = Math.min(samples.length, 256);
  if (n === 0) return [];
  const out: number[] = [];
  const count = Math.min(bins, Math.floor(n / 2));
  for (let k = 0; k < count; k += 1) {
    let re = 0;
    let im = 0;
    for (let i = 0; i < n; i += 1) {
      const angle = (2 * Math.PI * k * i) / n;
      re += samples[i] * Math.cos(angle);
      im -= samples[i] * Math.sin(angle);
    }
    out.push(Math.sqrt(re * re + im * im));
  }
  return out;
}

export async function collectFontSignals(opts: { max_fonts: number; max_detected: number }): Promise<Record<string, unknown>> {
  if (typeof document === "undefined") throw new Error("no_document");
  if (typeof (globalThis as any).CanvasRenderingContext2D === "undefined") throw new Error("no_canvas_2d");

  const list = buildFontList(opts.max_fonts);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no_canvas_2d");

  const testString = "The quick brown fox jumps over the lazy dog";
  const baseFonts = ["monospace", "sans-serif", "serif"];
  const baseWidths = baseFonts.map((f) => measureWidth(ctx, `${16}px ${f}`, testString));

  const detected: Array<Record<string, unknown>> = [];
  for (const font of list) {
    if (detected.length >= opts.max_detected) break;
    const width = measureWidth(ctx, `16px "${font}", ${baseFonts.join(",")}`, testString);
    let isDetected = false;
    for (const base of baseWidths) {
      if (Math.abs(width - base) > 0.5) {
        isDetected = true;
        break;
      }
    }
    if (!isDetected) continue;
    const metrics = measureFontMetrics(ctx, font);
    detected.push({ family: font, ...metrics });
  }

  return { tested: list.length, detected };
}

function measureWidth(ctx: CanvasRenderingContext2D, font: string, text: string): number {
  ctx.font = font;
  const m = ctx.measureText(text);
  return m.width;
}

function measureFontMetrics(ctx: CanvasRenderingContext2D, font: string): Record<string, unknown> {
  const text = "AaBbCcDdEeFfGg123";
  ctx.font = `16px "${font}"`;
  const m = ctx.measureText(text);
  const widths: number[] = [];
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    const w = ctx.measureText(ch).width;
    widths.push(Number(w.toFixed(3)));
  }
  return {
    width: m.width,
    actual_bounding_box_ascent: (m as any).actualBoundingBoxAscent,
    actual_bounding_box_descent: (m as any).actualBoundingBoxDescent,
    font_bounding_box_ascent: (m as any).fontBoundingBoxAscent,
    font_bounding_box_descent: (m as any).fontBoundingBoxDescent,
    char_widths: widths
  };
}

export function collectBrowserFeatures(): Record<string, unknown> {
  const features: Record<string, boolean> = {};

  for (const key of WINDOW_FEATURES) {
    features[`window.${key}`] = typeof (globalThis as any)[key] !== "undefined";
  }

  if (typeof navigator !== "undefined") {
    for (const key of NAVIGATOR_FEATURES) {
      features[`navigator.${key}`] = typeof (navigator as any)[key] !== "undefined";
    }
  }

  if (typeof document !== "undefined") {
    for (const key of DOCUMENT_FEATURES) {
      features[`document.${key}`] = typeof (document as any)[key] !== "undefined";
    }
  }

  if (typeof screen !== "undefined") {
    for (const key of SCREEN_FEATURES) {
      features[`screen.${key}`] = typeof (screen as any)[key] !== "undefined";
    }
  }

  for (const prefix of FEATURE_PREFIXES) {
    features[`window.${prefix}RequestAnimationFrame`] = typeof (globalThis as any)[`${prefix}RequestAnimationFrame`] !== "undefined";
    features[`window.${prefix}AudioContext`] = typeof (globalThis as any)[`${prefix}AudioContext`] !== "undefined";
    features[`window.${prefix}RTCPeerConnection`] = typeof (globalThis as any)[`${prefix}RTCPeerConnection`] !== "undefined";
  }

  const plugins = collectPlugins();
  const extensions = detectExtensionArtifacts();

  return { features, plugins, extensions };
}

function collectPlugins(): Array<Record<string, unknown>> {
  try {
    if (typeof navigator === "undefined" || !(navigator as any).plugins) return [];
    const list = Array.from((navigator as any).plugins as any[]);
    return list.slice(0, 20).map((p) => ({
      name: p?.name,
      filename: p?.filename,
      description: p?.description
    }));
  } catch {
    return [];
  }
}

function detectExtensionArtifacts(): string[] {
  const artifacts: Array<[string, () => boolean]> = [
    ["chrome_runtime", () => !!(globalThis as any).chrome?.runtime],
    ["edge_runtime", () => !!(globalThis as any).chrome?.app],
    ["firefox_addons", () => !!(globalThis as any).InstallTrigger],
    ["adblock", () => !!(globalThis as any).adblock || !!(globalThis as any).__adblocker],
    ["ghostery", () => !!(globalThis as any)._ghostery],
    ["evernote", () => !!(globalThis as any).Evernote],
    ["lastpass", () => !!(globalThis as any).LPFrame],
    ["grammarly", () => !!(globalThis as any).grammarly],
    ["meta_mask", () => !!(globalThis as any).ethereum],
    ["duckduckgo", () => !!(globalThis as any).duckduckgo],
    ["adguard", () => !!(globalThis as any).adguard],
    ["ublock", () => !!(globalThis as any).uBlockOrigin],
    ["privacy_badger", () => !!(globalThis as any).PBExtension]
  ];

  const detected: string[] = [];
  for (const [name, fn] of artifacts) {
    try {
      if (fn()) detected.push(name);
    } catch {
      // ignore
    }
  }
  return detected;
}

export function collectMonotonicSignals(): Record<string, unknown> {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  const platform = typeof navigator !== "undefined" ? (navigator as any).platform : undefined;
  const oscpu = typeof navigator !== "undefined" ? (navigator as any).oscpu : undefined;
  const buildID = typeof navigator !== "undefined" ? (navigator as any).buildID : undefined;

  const browser = parseBrowserVersion(ua);
  const os = parseOsVersion(ua);
  const webgl = collectWebglVersion();
  const api_versions = collectApiVersions();

  return {
    user_agent: ua,
    platform,
    oscpu,
    build_id: buildID,
    browser,
    os,
    webgl,
    api_versions
  };
}

function parseBrowserVersion(ua: string): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const chrome = /Chrome\/([0-9.]+)/.exec(ua) || /Chromium\/([0-9.]+)/.exec(ua);
  const edge = /Edg\/([0-9.]+)/.exec(ua);
  const firefox = /Firefox\/([0-9.]+)/.exec(ua);
  const safari = /Version\/([0-9.]+).*Safari/.exec(ua);

  if (edge) out.edge = edge[1];
  else if (chrome) out.chrome = chrome[1];
  else if (firefox) out.firefox = firefox[1];
  else if (safari) out.safari = safari[1];

  return out;
}

function parseOsVersion(ua: string): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const windows = /Windows NT ([0-9.]+)/.exec(ua);
  const mac = /Mac OS X ([0-9_]+)/.exec(ua);
  const ios = /OS ([0-9_]+) like Mac OS X/.exec(ua);
  const android = /Android ([0-9.]+)/.exec(ua);

  if (windows) out.windows = windows[1];
  if (mac) out.macos = mac[1].replace(/_/g, ".");
  if (ios) out.ios = ios[1].replace(/_/g, ".");
  if (android) out.android = android[1];

  return out;
}

function collectWebglVersion(): Record<string, unknown> {
  try {
    if (typeof document === "undefined") return {};
    const canvas = document.createElement("canvas");
    const gl = (canvas.getContext("webgl2") || canvas.getContext("webgl") || canvas.getContext("experimental-webgl")) as WebGLRenderingContext | null;
    if (!gl) return {};
    return {
      version: gl.getParameter(gl.VERSION),
      shading_language_version: gl.getParameter(gl.SHADING_LANGUAGE_VERSION)
    };
  } catch {
    return {};
  }
}

function collectApiVersions(): Record<string, unknown> {
  return {
    indexeddb: typeof indexedDB !== "undefined" ? 1 : 0,
    service_worker: typeof navigator !== "undefined" && "serviceWorker" in navigator ? 1 : 0,
    webrtc: typeof (globalThis as any).RTCPeerConnection !== "undefined" ? 1 : 0,
    webassembly: typeof WebAssembly !== "undefined" ? 1 : 0,
    webgpu: typeof (globalThis as any).GPU !== "undefined" ? 1 : 0
  };
}

export async function collectStabilitySignals(): Promise<{ semi_stable: Record<string, unknown>; volatile: Record<string, unknown> }> {
  const semiStable: Record<string, unknown> = {};
  const volatileSignals: Record<string, unknown> = {};
  try {
    semiStable.timezone =
      typeof Intl !== "undefined" && typeof Intl.DateTimeFormat === "function"
        ? Intl.DateTimeFormat().resolvedOptions().timeZone
        : undefined;
  } catch {
    semiStable.timezone = undefined;
  }

  try {
    if (typeof navigator !== "undefined") {
      semiStable.languages = Array.isArray(navigator.languages) ? [...navigator.languages] : navigator.language ? [navigator.language] : [];
      semiStable.cookie_enabled = navigator.cookieEnabled;
      semiStable.do_not_track = (navigator as any).doNotTrack;
      semiStable.global_privacy_control = (navigator as any).globalPrivacyControl;
    }
  } catch {
    // ignore
  }

  volatileSignals.network = collectNetworkSignals();
  volatileSignals.performance = collectPerformanceSignals();
  volatileSignals.memory = collectMemorySignals();
  volatileSignals.battery = await collectBatterySignals();

  return { semi_stable: semiStable, volatile: volatileSignals };
}

function collectNetworkSignals(): Record<string, unknown> {
  try {
    if (typeof navigator === "undefined") return {};
    const conn = (navigator as any).connection || (navigator as any).mozConnection || (navigator as any).webkitConnection;
    if (!conn) return {};
    return {
      type: conn.type,
      effective_type: conn.effectiveType,
      rtt_ms: typeof conn.rtt === "number" ? Math.floor(conn.rtt) : undefined,
      downlink_mbps: conn.downlink,
      save_data: conn.saveData
    };
  } catch {
    return {};
  }
}

function collectPerformanceSignals(): Record<string, unknown> {
  try {
    if (typeof performance === "undefined") return {};
    const navEntry = (performance.getEntriesByType && performance.getEntriesByType("navigation")[0]) as any;
    if (navEntry) {
      return {
        dom_complete: navEntry.domComplete,
        dom_interactive: navEntry.domInteractive,
        response_end: navEntry.responseEnd,
        load_event_end: navEntry.loadEventEnd,
        type: navEntry.type
      };
    }
    const timing = (performance as any).timing;
    if (timing) {
      return {
        dom_complete: timing.domComplete,
        dom_interactive: timing.domInteractive,
        response_end: timing.responseEnd,
        load_event_end: timing.loadEventEnd
      };
    }
    return {};
  } catch {
    return {};
  }
}

function collectMemorySignals(): Record<string, unknown> {
  try {
    const mem = (performance as any).memory;
    if (!mem) return {};
    return {
      js_heap_size_limit: mem.jsHeapSizeLimit,
      total_js_heap_size: mem.totalJSHeapSize,
      used_js_heap_size: mem.usedJSHeapSize
    };
  } catch {
    return {};
  }
}

async function collectBatterySignals(): Promise<Record<string, unknown>> {
  try {
    if (typeof navigator === "undefined") return {};
    const getBattery = (navigator as any).getBattery;
    if (typeof getBattery !== "function") return {};
    const bat = await getBattery.call(navigator);
    return {
      charging: bat?.charging,
      level: bat?.level,
      charging_time: bat?.chargingTime,
      discharging_time: bat?.dischargingTime
    };
  } catch {
    return {};
  }
}

export async function collectEnvironmentalSignals(sampleWindowMs: number): Promise<Record<string, unknown>> {
  const start = perfNow();
  const cpuSamples: number[] = [];
  const memorySamples: number[] = [];
  const frameTimes: number[] = [];
  let gcEvents: number[] = [];

  let observer: PerformanceObserver | undefined;
  try {
    if (typeof PerformanceObserver !== "undefined") {
      observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if ((entry as any).duration) gcEvents.push((entry as any).duration);
        }
      });
      observer.observe({ type: "gc", buffered: true } as any);
    }
  } catch {
    // ignore
  }

  const rafTimes: number[] = [];
  let rafHandle = 0;
  if (typeof requestAnimationFrame === "function") {
    const rafLoop = (ts: number) => {
      rafTimes.push(ts);
      if (perfNow() - start < sampleWindowMs) {
        rafHandle = requestAnimationFrame(rafLoop);
      }
    };
    rafHandle = requestAnimationFrame(rafLoop);
  }

  const intervalMs = 100;
  const deadline = start + sampleWindowMs;
  let lastTick = perfNow();
  while (perfNow() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
    const now = perfNow();
    const drift = now - lastTick - intervalMs;
    cpuSamples.push(Math.max(0, Math.floor(drift)));
    lastTick = now;
    const mem = (performance as any).memory;
    if (mem && typeof mem.usedJSHeapSize === "number") {
      memorySamples.push(mem.usedJSHeapSize);
    }
  }

  if (rafHandle && typeof cancelAnimationFrame === "function") cancelAnimationFrame(rafHandle);
  if (observer) {
    try {
      observer.disconnect();
    } catch {
      // ignore
    }
  }

  if (rafTimes.length > 1) {
    for (let i = 1; i < rafTimes.length; i += 1) {
      frameTimes.push(Math.max(0, rafTimes[i] - rafTimes[i - 1]));
    }
  }

  const durationMs = Math.max(0, Math.floor(perfNow() - start));
  const fps = frameTimes.length ? Math.round(1000 / (frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length)) : undefined;

  return {
    duration_ms: durationMs,
    cpu_samples_ms: cpuSamples,
    memory_samples: memorySamples,
    frame_times_ms: frameTimes,
    fps,
    gc_events_ms: gcEvents
  };
}

export function collectAntiEvasionSignals(input: {
  ua: string;
  features: Record<string, unknown>;
  canvas_poisoned?: boolean;
  webgl_poisoned?: boolean;
}): Record<string, unknown> {
  const flags: Record<string, boolean> = {};
  const ua = input.ua || "";

  flags.webdriver = typeof navigator !== "undefined" && (navigator as any).webdriver === true;
  flags.headless = /HeadlessChrome|Headless/i.test(ua);
  flags.ua_mobile_no_touch = /Mobile|Android|iPhone|iPad/i.test(ua) && typeof navigator !== "undefined" && (navigator as any).maxTouchPoints === 0;
  flags.chrome_without_chrome = /Chrome\//.test(ua) && !(globalThis as any).chrome;
  flags.plugins_empty = typeof navigator !== "undefined" && Array.isArray((navigator as any).plugins) && (navigator as any).plugins.length === 0;
  flags.languages_empty = typeof navigator !== "undefined" && Array.isArray((navigator as any).languages) && (navigator as any).languages.length === 0;

  if (input.canvas_poisoned !== undefined) flags.canvas_poisoned = !!input.canvas_poisoned;
  if (input.webgl_poisoned !== undefined) flags.webgl_poisoned = !!input.webgl_poisoned;

  return { flags };
}

export async function collectMediaDeviceSignals(): Promise<Record<string, unknown>> {
  return await enumerateMediaDevices();
}
