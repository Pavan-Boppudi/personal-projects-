"use client";

import { useEffect, useMemo, useState } from "react";

type LocalizationRegion = {
  x: number;
  y: number;
  w: number;
  h: number;
  score?: number;
  area_ratio?: number;
};

type AnalysisResult = {
  analysis_id?: string;
  status?: string;
  timings_ms?: Record<string, number>;
  result?: {
    timings_ms?: Record<string, number>;
    decision?: {
      label?: string;
      risk_score?: number;
      confidence?: number;
      recommended_action?: string;
      reason_codes?: string[];
    };
    forensics_report?: {
      anomaly_score?: number;
      anomaly_label?: string;
      anomaly_regions?: LocalizationRegion[];
      model_scores?: Record<string, { score?: number; model_version?: string }>;
      checks?: {
        top_rules?: Array<{ rule_id?: string; category?: string; strength?: number }>;
      };
    };
    localization?: {
      ok?: boolean;
      reason?: string | null;
      image_width?: number;
      image_height?: number;
      heatmap_png_base64?: string | null;
      mask_png_base64?: string | null;
      regions?: LocalizationRegion[];
      signals?: Record<string, number | null>;
    };
    tamper_hints?: {
      photo_of_photo_likely?: boolean;
      screenshot_likely?: boolean;
      ai_inpainting_likely?: boolean;
      manual_edit_likely?: boolean;
      notes?: string[];
    };
    rules?: {
      triggered_rules?: Array<{ rule_id: string; strength?: number; notes?: string }>;
    };
  };
};

function formatNumber(value?: number | null) {
  if (value === undefined || value === null || Number.isNaN(value)) return "—";
  return value.toFixed(3);
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "number") return Number.isFinite(value) ? value.toFixed(4) : "—";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

export default function Page() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [analysisId, setAnalysisId] = useState<string | null>(null);

  const canSubmit = useMemo(() => Boolean(file) && !isSubmitting, [file, isSubmitting]);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function pollOnce(id: string) {
    const pollResp = await fetch(`/api/analyses/${id}/wait?timeout_ms=25000&poll_ms=300`, {
      method: "GET"
    });
    const pollPayload = (await pollResp.json()) as AnalysisResult;
    if (!pollResp.ok) {
      setError(JSON.stringify(pollPayload, null, 2));
      return;
    }
    setStatus(String(pollPayload.status ?? "unknown"));
    if (pollPayload.status === "completed" || pollPayload.status === "failed") {
      setResult(pollPayload);
    } else {
      setResult(pollPayload);
      setError("Analysis still running. Click Refresh status.");
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;

    setIsSubmitting(true);
    setError(null);
    setResult(null);
    setStatus(null);
    setAnalysisId(null);

    try {
      const formData = new FormData();
      formData.append("image", file);

      const resp = await fetch("/api/analyses", {
        method: "POST",
        body: formData
      });

      const payload = (await resp.json()) as AnalysisResult;

      if (!resp.ok) {
        setError(JSON.stringify(payload, null, 2));
        return;
      }

      const analysisId = String(payload.analysis_id);
      setAnalysisId(analysisId);
      setStatus(String(payload.status ?? "queued"));
      await pollOnce(analysisId);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsSubmitting(false);
    }
  }

  const localization = result?.result?.localization;
  const decision = result?.result?.decision;
  const forensics = result?.result?.forensics_report;
  const hints = result?.result?.tamper_hints;
  const signals = result?.result?.signals ?? {};
  const localizationSignals = localization?.signals ?? {};
  const timings = result?.result?.timings_ms ?? {};
  const patchAnalysis = forensics?.checks?.patch_analysis;
  const modelScores = forensics?.model_scores ?? {};
  const sizeWarning =
    localization?.reason === "image_too_small" ||
    localization?.reason?.startsWith("decode_failed") ||
    (typeof signals.width === "number" && typeof signals.height === "number" && (signals.width < 96 || signals.height < 96));
  const heatmapUrl = localization?.heatmap_png_base64
    ? `data:image/png;base64,${localization.heatmap_png_base64}`
    : null;
  const regions = (localization?.regions ?? forensics?.anomaly_regions) ?? [];
  const viewBoxWidth = localization?.image_width ?? 1;
  const viewBoxHeight = localization?.image_height ?? 1;

  return (
    <main>
      <div className="hero">
        <span className="hero-badge">Photo Forensics Engine</span>
        <h1>Kaidetect Forensics Console</h1>
        <p>
          Detect tampering, AI inpainting, and photo-of-photo laundering with pixel-level localization and explainable
          cues.
        </p>
        <div style={{ marginTop: "0.75rem" }}>
          <a href="/datasets/ai-vs-real" style={{ textDecoration: "none" }}>
            <button type="button">Open Dataset Navigator</button>
          </a>
        </div>
      </div>

      <div className="grid">
        <div className="card">
          <form onSubmit={onSubmit} className="form-row">
            <label>
              Upload Evidence Photo
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </label>
            <button type="submit" disabled={!canSubmit}>
              {isSubmitting ? "Analyzing…" : "Run Forensics"}
            </button>
            <span className="muted">Supports JPEG, PNG, WebP. Runs in ~1-3 seconds per image.</span>
          </form>
        </div>

        <div className="card status-grid">
          <div>
            <div className="status-label">Pipeline Status</div>
            <div className="status-value">{status ?? "Idle"}</div>
          </div>
          <div>
            <div className="status-label">Decision</div>
            <div className="status-value">{decision?.label ?? "—"}</div>
          </div>
          <div className="pill-row">
            <span className="pill accent">Risk {formatNumber(decision?.risk_score)}</span>
            <span className="pill accent">Anomaly {formatNumber(forensics?.anomaly_score)}</span>
            <span className="pill">Confidence {formatNumber(decision?.confidence)}</span>
            <span className="pill warning">{decision?.recommended_action ?? "—"}</span>
          </div>
          {Object.keys(modelScores).length ? (
            <div className="pill-row">
              {Object.entries(modelScores).map(([key, val]) => (
                <span key={key} className="pill accent">
                  {key} {formatNumber(val?.score)}
                </span>
              ))}
            </div>
          ) : null}
          <div className="pill-row">
            {hints?.photo_of_photo_likely ? <span className="pill warning">Photo of Photo</span> : null}
            {hints?.screenshot_likely ? <span className="pill warning">Screenshot Likely</span> : null}
            {hints?.ai_inpainting_likely ? <span className="pill danger">AI Inpainting</span> : null}
            {hints?.manual_edit_likely ? <span className="pill danger">Manual Edit</span> : null}
            {sizeWarning ? <span className="pill warning">Image Too Small / Decode Issue</span> : null}
          </div>
          <div className="muted">
            {hints?.notes?.length ? hints.notes.join(" ") : "No strong tamper hints yet."}
          </div>
          <div style={{ marginTop: "0.75rem", fontSize: "0.85rem", color: "#444" }}>
            <div style={{ fontWeight: 600, marginBottom: "0.35rem" }}>Timing (ms)</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "0.4rem" }}>
              {Object.entries(timings).map(([key, value]) => (
                <div key={key} style={{ background: "#f5f5f7", padding: "0.35rem 0.5rem", borderRadius: 6 }}>
                  {key}: {formatNumber(value)}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="card viewer" style={{ marginTop: 20 }}>
        <h2>Localization</h2>
        <p className="muted">
          Heatmap + bounding boxes highlight the most suspicious regions. Use alongside decision and rule evidence.
        </p>
        <div className="image-stage">
          {previewUrl ? <img src={previewUrl} alt="Upload preview" /> : null}
          {heatmapUrl ? <img src={heatmapUrl} alt="Heatmap" className="overlay heatmap" /> : null}
          {regions.length ? (
            <svg
              className="overlay"
              viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`}
              preserveAspectRatio="none"
            >
              {regions.map((region, idx) => (
                <g key={`${region.x}-${region.y}-${idx}`}>
                  <rect className="region-fill" x={region.x} y={region.y} width={region.w} height={region.h} />
                  <rect className="region-strokes" x={region.x} y={region.y} width={region.w} height={region.h} />
                </g>
              ))}
            </svg>
          ) : null}
        </div>
        <div className="muted">
          {localization?.ok
            ? localization?.reason
              ? `Localization note: ${localization.reason}`
              : "Localization ready."
            : "Localization unavailable for this image."}
        </div>
        {forensics?.checks?.top_rules?.length ? (
          <div style={{ marginTop: 12 }}>
            <div className="status-label">Top Rule Hits</div>
            <div className="pill-row">
              {forensics.checks.top_rules.slice(0, 6).map((rule) => (
                <span key={rule.rule_id} className="pill">
                  {rule.rule_id} {rule.strength !== undefined ? formatNumber(rule.strength) : ""}
                </span>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <h2>Signals Considered</h2>
        <p className="muted">Every parameter used by the pipeline for scoring and anomaly detection.</p>
        <div className="status-grid" style={{ marginTop: 12 }}>
          {Object.entries(signals).map(([key, value]) => (
            <div key={key}>
              <div className="status-label">{key}</div>
              <div className="status-value">{formatValue(value)}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <h2>Localization Signals</h2>
        <p className="muted">Heatmap and patch-anomaly statistics.</p>
        <div className="status-grid" style={{ marginTop: 12 }}>
          {Object.entries(localizationSignals).map(([key, value]) => (
            <div key={key}>
              <div className="status-label">{key}</div>
              <div className="status-value">{formatValue(value)}</div>
            </div>
          ))}
        </div>
        {patchAnalysis ? (
          <div style={{ marginTop: 16 }}>
            <div className="status-label">Patch Analysis</div>
            <pre style={{ maxHeight: 240, overflowY: "auto" }}>
              {JSON.stringify(patchAnalysis, null, 2)}
            </pre>
          </div>
        ) : null}
      </div>

      {error ? (
        <div className="card" style={{ marginTop: 20 }}>
          <h2>Error</h2>
          <pre>{error}</pre>
        </div>
      ) : null}

      {result ? (
        <div className="card" style={{ marginTop: 20 }}>
          <h2>Raw Result</h2>
          <pre>{JSON.stringify(result, null, 2)}</pre>
        </div>
      ) : null}
    </main>
  );
}
