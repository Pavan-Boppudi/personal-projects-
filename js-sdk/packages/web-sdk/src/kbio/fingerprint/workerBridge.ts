import { checksum32, toPlainArray, truncateString } from "./utils";

export type WorkerTask =
  | { type: "canvas"; payload: { max_pixels: number; glyph_pixels: number; poison_runs: number; max_data_url_len: number } }
  | { type: "fonts"; payload: { fonts: string[]; max_detected: number } };

let workerRef: Worker | undefined;
let workerReady = false;
let workerQueue: Array<{ task: WorkerTask; resolve: (v: unknown) => void; reject: (e: Error) => void }> = [];

export async function runWorkerTask(task: WorkerTask): Promise<unknown> {
  if (typeof Worker === "undefined" || typeof (globalThis as any).OffscreenCanvas === "undefined") {
    throw new Error("worker_unavailable");
  }

  if (!workerRef) initWorker();
  if (!workerRef) throw new Error("worker_init_failed");

  return await new Promise((resolve, reject) => {
    workerQueue.push({ task, resolve, reject });
    pumpWorker();
  });
}

function initWorker(): void {
  try {
    const script = buildWorkerScript();
    const blob = new Blob([script], { type: "application/javascript" });
    const url = URL.createObjectURL(blob);
    workerRef = new Worker(url);
    workerRef.onmessage = (ev: MessageEvent) => {
      const msg = ev.data || {};
      const next = workerQueue.shift();
      if (!next) return;
      if (msg && msg.ok) next.resolve(msg.value);
      else next.reject(new Error(msg?.error ?? "worker_task_failed"));
    };
    workerRef.onerror = () => {
      workerReady = false;
    };
    workerReady = true;
  } catch {
    workerRef = undefined;
    workerReady = false;
  }
}

function pumpWorker(): void {
  if (!workerRef || !workerReady) return;
  if (!workerQueue.length) return;
  const entry = workerQueue[0];
  try {
    workerRef.postMessage(entry.task);
  } catch (e) {
    workerQueue.shift();
    entry.reject(e instanceof Error ? e : new Error("worker_post_failed"));
  }
}

function buildWorkerScript(): string {
  return `
    const checksum32 = ${checksum32.toString()};
    const toPlainArray = ${toPlainArray.toString()};
    const truncateString = ${truncateString.toString()};

    self.onmessage = async (ev) => {
      const msg = ev.data || {};
      try {
        if (msg.type === 'canvas') {
          const res = await collectCanvas(msg.payload);
          self.postMessage({ ok: true, value: res });
          return;
        }
        if (msg.type === 'fonts') {
          const res = await collectFonts(msg.payload);
          self.postMessage({ ok: true, value: res });
          return;
        }
        self.postMessage({ ok: false, error: 'unknown_task' });
      } catch (e) {
        self.postMessage({ ok: false, error: e && e.message ? e.message : 'worker_error' });
      }
    };

    function collectCanvas(opts) {
      if (typeof OffscreenCanvas === 'undefined') throw new Error('no_offscreen_canvas');
      const dpr = 1;
      const canvas = new OffscreenCanvas(300 * dpr, 150 * dpr);
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('no_canvas_2d');
      drawCanvasScene(ctx);
      let dataUrl;
      try {
        if (canvas.convertToBlob) {
          // data URL not available in worker; skip
          dataUrl = undefined;
        }
      } catch (e) {
        dataUrl = undefined;
      }
      let pixelData = [];
      try {
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        pixelData = toPlainArray(data, opts.max_pixels * 4);
      } catch {}
      const checksum = pixelData.length ? checksum32(pixelData) : undefined;
      const metrics = measureTextMetrics(ctx, 'kbio fingerprint test lock');
      const glyphs = collectGlyphs(opts.glyph_pixels);
      const poison = detectPoisoning(opts.poison_runs, () => {
        drawCanvasScene(ctx);
        try {
          const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
          return checksum32(toPlainArray(data, opts.max_pixels * 4));
        } catch {
          return -1;
        }
      });
      return { size: { width: canvas.width, height: canvas.height, dpr }, data_url: dataUrl, pixel_data: pixelData, pixel_checksum: checksum, text_metrics: metrics, glyph_signatures: glyphs, poisoning_detected: poison.detected, poisoning_samples: poison.samples };
    }

    function drawCanvasScene(ctx) {
      ctx.clearRect(0, 0, 300, 150);
      ctx.fillStyle = '#f60';
      ctx.fillRect(0, 0, 300, 150);
      const gradient = ctx.createLinearGradient(0, 0, 300, 150);
      gradient.addColorStop(0, '#069');
      gradient.addColorStop(1, '#4d0');
      ctx.fillStyle = gradient;
      ctx.fillRect(10, 10, 280, 130);
      ctx.fillStyle = '#111';
      ctx.font = '16px Arial';
      ctx.fillText('kbio fingerprint test lock', 12, 28);
    }

    function measureTextMetrics(ctx, text) {
      const m = ctx.measureText(text);
      return {
        width: m.width,
        actual_bounding_box_ascent: m.actualBoundingBoxAscent,
        actual_bounding_box_descent: m.actualBoundingBoxDescent,
        font_bounding_box_ascent: m.fontBoundingBoxAscent,
        font_bounding_box_descent: m.fontBoundingBoxDescent
      };
    }

    function collectGlyphs(glyphPixels) {
      const glyphs = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
      const out = {};
      const gc = new OffscreenCanvas(20, 20);
      const gctx = gc.getContext('2d');
      if (!gctx) return out;
      gctx.textBaseline = 'top';
      for (let i = 0; i < glyphs.length; i++) {
        const ch = glyphs[i];
        gctx.clearRect(0, 0, 20, 20);
        gctx.fillStyle = '#000';
        gctx.font = '14px Arial';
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

    function detectPoisoning(runs, renderer) {
      const samples = [];
      for (let i = 0; i < Math.max(1, runs); i++) samples.push(renderer());
      const uniq = new Set(samples.filter((v) => v >= 0));
      return { detected: uniq.size > 1, samples };
    }

    async function collectFonts(opts) {
      if (typeof OffscreenCanvas === 'undefined') throw new Error('no_offscreen_canvas');
      const canvas = new OffscreenCanvas(100, 30);
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('no_canvas_2d');
      const fonts = Array.isArray(opts.fonts) ? opts.fonts : [];
      const detected = [];
      const test = 'The quick brown fox';
      const base = ['monospace', 'sans-serif', 'serif'];
      const baseWidths = base.map((f) => { ctx.font = '16px ' + f; return ctx.measureText(test).width; });
      for (const font of fonts) {
        ctx.font = '16px "' + font + '",' + base.join(',');
        const w = ctx.measureText(test).width;
        let ok = false;
        for (const b of baseWidths) if (Math.abs(w - b) > 0.5) ok = true;
        if (ok) detected.push({ family: font, width: w });
        if (detected.length >= (opts.max_detected || 50)) break;
      }
      return { tested: fonts.length, detected };
    }
  `;
}
