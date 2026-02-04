"use client";

import { useMemo, useState } from "react";
import { KBIO_ENV } from "../lib/kbio";

type AnalysisResponse = {
  analysis_id: string;
  status: string;
  result?: Record<string, unknown> | null;
  failure?: Record<string, unknown> | null;
};

type DecisionSummary = {
  label?: string;
  recommended_action?: string;
  risk_score?: number;
  evidence_grade?: string;
  confidence?: number;
};

const workflowOptions = [
  { value: "ai_generated", label: "AI Generated" },
  { value: "ai_edited", label: "AI Edited" },
  { value: "photo_of_photo", label: "Photo of Photo" }
];

export default function PhotoForensicsPage() {
  const [mode, setMode] = useState<"upload" | "url">("upload");
  const [tenantId, setTenantId] = useState("dev");
  const [imageUrl, setImageUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [localizationView, setLocalizationView] = useState<"heatmap" | "mask" | "overlay">(
    "overlay"
  );
  const [overlayOpacity, setOverlayOpacity] = useState(0.55);
  const [isLoading, setIsLoading] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const apiBaseUrl = useMemo(() => KBIO_ENV.apiBaseUrl, []);

  const decisionSummary = useMemo<DecisionSummary | null>(() => {
    const decision = (result?.result as Record<string, unknown> | undefined)?.decision as
      | Record<string, unknown>
      | undefined;
    if (!decision) return null;
    return {
      label: decision.label as string | undefined,
      recommended_action: decision.recommended_action as string | undefined,
      risk_score: decision.risk_score as number | undefined,
      evidence_grade: decision.evidence_grade as string | undefined,
      confidence: decision.confidence as number | undefined
    };
  }, [result]);

  const primaryWorkflowId = useMemo(() => {
    const res = (result?.result as Record<string, unknown> | undefined) ?? undefined;
    return (res?.primary_workflow_id as string | undefined) ?? (res?.workflow_id as string | undefined);
  }, [result]);

  const primaryWorkflowLabel = useMemo(() => {
    if (!primaryWorkflowId) return "Auto (all workflows)";
    return workflowOptions.find((opt) => opt.value === primaryWorkflowId)?.label ?? primaryWorkflowId;
  }, [primaryWorkflowId]);

  const ruleSummary = useMemo(() => {
    const rules = (result?.result as Record<string, unknown> | undefined)?.rules as
      | Record<string, unknown>
      | undefined;
    const triggered = (rules?.triggered_rules as Record<string, unknown>[] | undefined) ?? [];
    return {
      libraryVersion: rules?.rule_library_version as string | undefined,
      triggeredCount: triggered.length,
      triggered
    };
  }, [result]);

  const timings = useMemo(() => {
    const timingsObj = (result?.result as Record<string, unknown> | undefined)?.timings_ms as
      | Record<string, number>
      | undefined;
    return timingsObj ?? null;
  }, [result]);

  const signals = useMemo(() => {
    return (result?.result as Record<string, unknown> | undefined)?.signals as
      | Record<string, unknown>
      | undefined;
  }, [result]);

  const modelScores = useMemo(() => {
    return (result?.result as Record<string, unknown> | undefined)?.model_scores as
      | Record<string, { model_version?: string; score?: number; feature_count?: number }>
      | undefined;
  }, [result]);

  const localization = useMemo(() => {
    return (result?.result as Record<string, unknown> | undefined)?.localization as
      | Record<string, unknown>
      | undefined;
  }, [result]);

  const forensicsReport = useMemo(() => {
    return (result?.result as Record<string, unknown> | undefined)?.forensics_report as
      | Record<string, unknown>
      | undefined;
  }, [result]);

  const createAnalysis = async () => {
    setError(null);
    setResult(null);
    setStatusText(null);
    setIsLoading(true);

    try {
      const headers: Record<string, string> = {
        "x-tenant-id": tenantId,
        "x-workflow-id": "all"
      };

      let response: Response;
      if (mode === "upload") {
        if (!file) {
          throw new Error("Please select a file.");
        }
        if (!previewUrl) {
          const tempUrl = URL.createObjectURL(file);
          setPreviewUrl(tempUrl);
        }
        const formData = new FormData();
        formData.append("image", file);
        response = await fetch(`${apiBaseUrl}/v1/analyses`, {
          method: "POST",
          headers,
          body: formData
        });
      } else {
        if (!imageUrl.trim()) {
          throw new Error("Please provide an image URL.");
        }
        response = await fetch(`${apiBaseUrl}/v1/analyses`, {
          method: "POST",
          headers: {
            ...headers,
            "content-type": "application/json"
          },
          body: JSON.stringify({ image_url: imageUrl.trim() })
        });
      }

      const payload = (await response.json()) as AnalysisResponse;
      setResult(payload);

      if (response.status === 202 && payload.analysis_id) {
        setStatusText("Queued. Waiting for analysis to complete...");
        const wait = await fetch(
          `${apiBaseUrl}/v1/analyses/${payload.analysis_id}/wait?timeout_ms=60000&poll_ms=500`,
          {
            headers
          }
        );
        const waitPayload = (await wait.json()) as AnalysisResponse;
        setResult(waitPayload);
        setStatusText(waitPayload.status === "completed" ? "Analysis complete." : "Analysis pending.");
      } else {
        setStatusText(payload.status ? `Status: ${payload.status}` : "Received response.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileChange = (next: File | null) => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setFile(next);
    if (next) {
      setPreviewUrl(URL.createObjectURL(next));
    } else {
      setPreviewUrl(null);
    }
  };

  const effectivePreviewUrl = useMemo(() => {
    if (previewUrl) return previewUrl;
    if (mode === "url" && imageUrl.trim()) return imageUrl.trim();
    return null;
  }, [previewUrl, mode, imageUrl]);

  return (
    <div className="page photo-forensics">
      <section className="hero photo-forensics-hero">
        <div className="hero-grid">
          <div>
            <span className="badge">Photo Forensics</span>
            <h1>Photo Forensics</h1>
            <p>
              Upload an image or provide a URL to evaluate AI-generated or tampered-photo signals.
            </p>
            <div className="hero-actions">
              <span className="pill">Realtime analysis</span>
              <span className="pill">Localize tampering</span>
              <span className="pill">Explainable signals</span>
            </div>
          </div>
          <div className="signal-stack">
            <div className="signal-card">
              <strong>API Base</strong>
              <span>{apiBaseUrl}</span>
            </div>
            <div className="signal-card">
              <strong>Workflow</strong>
              <span>{primaryWorkflowLabel}</span>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="form-card forensics-form">
          <h2>Run a forensics check</h2>
          <div className="form-grid forensics-grid">
            <div className="form-field">
              <label className="field-label">Tenant ID</label>
              <input
                className="form-input"
                value={tenantId}
                onChange={(e) => setTenantId(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label className="field-label">Mode</label>
              <div className="form-toggle">
                <button
                  type="button"
                  className={`toggle-pill ${mode === "upload" ? "active" : ""}`}
                  onClick={() => setMode("upload")}
                >
                  Upload
                </button>
                <button
                  type="button"
                  className={`toggle-pill ${mode === "url" ? "active" : ""}`}
                  onClick={() => setMode("url")}
                >
                  URL
                </button>
              </div>
            </div>
          </div>

          {mode === "upload" ? (
            <div className="form-field forensics-drop">
              <label className="field-label">Image File</label>
              <div className="dropzone">
                <input
                  className="form-input"
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
                />
                <div>
                  <strong>{file?.name ?? "Drop an image or browse"}</strong>
                  <p>{file ? `${Math.round(file.size / 1024)} KB` : "JPG, PNG, WEBP supported"}</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="form-field">
              <label className="field-label">Image URL</label>
              <input
                className="form-input"
                placeholder="https://example.com/image.jpg"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
              />
            </div>
          )}

          <div className="form-actions">
            <button className="btn primary" onClick={createAnalysis} disabled={isLoading}>
              {isLoading ? "Running..." : "Run Forensics"}
            </button>
          </div>

          {statusText ? <p className="muted">{statusText}</p> : null}
          {error ? (
            <span className="status-pill" data-state="error">
              {error}
            </span>
          ) : null}
        </div>
      </section>

      <section className="section">
        <div className="card forensics-preview">
          <h2>Input Preview</h2>
          <div className="card-grid">
            <div className="card">
              <span className="tag">Source</span>
              <h3>{mode === "upload" ? "Upload" : "URL"}</h3>
              <p>{mode === "upload" ? file?.name ?? "No file" : imageUrl || "No URL"}</p>
            </div>
            <div className="card">
              <span className="tag">Details</span>
              <h3>{file ? `${Math.round(file.size / 1024)} KB` : "n/a"}</h3>
              <p>{file?.type ?? "image/*"}</p>
            </div>
            <div className="card">
              <span className="tag">Workflow</span>
              <h3>{primaryWorkflowLabel}</h3>
              <p>Tenant: {tenantId}</p>
            </div>
          </div>
          {previewUrl ? (
            <div style={{ marginTop: "16px" }}>
              <img
                src={previewUrl}
                alt="Uploaded preview"
                style={{ maxWidth: "100%", borderRadius: "18px", border: "1px solid rgba(255,255,255,0.1)" }}
              />
            </div>
          ) : null}
        </div>
      </section>

      {decisionSummary ? (
        <section className="section">
          <div className="card">
            <h2>Decision Summary</h2>
            <div className="card-grid">
              <div className="card">
                <span className="tag">Label</span>
                <h3>{decisionSummary.label ?? "n/a"}</h3>
                <p>Recommended: {decisionSummary.recommended_action ?? "n/a"}</p>
              </div>
              <div className="card">
                <span className="tag">Risk Score</span>
                <h3>{decisionSummary.risk_score ?? "n/a"}</h3>
                <p>Evidence grade: {decisionSummary.evidence_grade ?? "n/a"}</p>
              </div>
              <div className="card">
                <span className="tag">Confidence</span>
                <h3>{decisionSummary.confidence ?? "n/a"}</h3>
                <p>Workflow: {primaryWorkflowLabel}</p>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {signals ? (
        <section className="section">
          <div className="card">
            <h2>Signal Summary</h2>
            <div className="card-grid">
              <div className="card">
                <span className="tag">Dimensions</span>
                <h3>
                  {String(signals.width ?? "n/a")} × {String(signals.height ?? "n/a")}
                </h3>
                <p>Container: {String(signals.container ?? "n/a")}</p>
              </div>
              <div className="card">
                <span className="tag">Compression</span>
                <h3>{String(signals.jpeg_quality_estimate ?? "n/a")}</h3>
                <p>Ratio: {String(signals.compression_ratio ?? "n/a")}</p>
              </div>
              <div className="card">
                <span className="tag">EXIF</span>
                <h3>{String(signals.exif_present ?? "n/a")}</h3>
                <p>Software: {String(signals.exif_software ?? "n/a")}</p>
              </div>
            </div>
            <pre className="code-block">{JSON.stringify(signals, null, 2)}</pre>
          </div>
        </section>
      ) : null}

      {modelScores ? (
        <section className="section">
          <div className="card">
            <h2>Model Scores</h2>
            <div className="card-grid">
              {Object.entries(modelScores).map(([key, value]) => (
                <div key={key} className="card">
                  <span className="tag">{key}</span>
                  <h3>{value?.score ?? "n/a"}</h3>
                  <p>Version: {value?.model_version ?? "n/a"}</p>
                  <p>Features: {value?.feature_count ?? "n/a"}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {localization ? (
        <section className="section">
          <div className="card">
            <h2>Localization</h2>
            <div className="card-grid">
              <div className="card">
                <span className="tag">Status</span>
                <h3>{String(localization.ok ?? "n/a")}</h3>
                <p>{String(localization.reason ?? "n/a")}</p>
              </div>
              <div className="card forensics-localization-viewer">
                <div className="forensics-localization-header">
                  <span className="tag">Viewer</span>
                  <div className="forensics-seg">
                    <button
                      type="button"
                      className={localizationView === "overlay" ? "active" : ""}
                      onClick={() => setLocalizationView("overlay")}
                    >
                      Overlay
                    </button>
                    <button
                      type="button"
                      className={localizationView === "heatmap" ? "active" : ""}
                      onClick={() => setLocalizationView("heatmap")}
                    >
                      Heatmap
                    </button>
                    <button
                      type="button"
                      className={localizationView === "mask" ? "active" : ""}
                      onClick={() => setLocalizationView("mask")}
                    >
                      Mask
                    </button>
                  </div>
                </div>

                {localizationView === "overlay" ? (
                  <>
                    <div className="forensics-localization-stage">
                      {effectivePreviewUrl ? (
                        <img className="forensics-stage-base" src={effectivePreviewUrl} alt="Preview" />
                      ) : (
                        <div className="forensics-stage-placeholder">
                          <strong>No preview available</strong>
                          <p>Upload an image (or provide a URL) to see overlay.</p>
                        </div>
                      )}
                      {effectivePreviewUrl && (localization.heatmap_color_png_base64 || localization.heatmap_png_base64) ? (
                        <img
                          className="forensics-stage-overlay"
                          src={`data:image/png;base64,${String(
                            localization.heatmap_color_png_base64 || localization.heatmap_png_base64
                          )}`}
                          alt="Heatmap overlay"
                          style={{ opacity: overlayOpacity }}
                          loading="lazy"
                        />
                      ) : null}
                    </div>
                    <div className="forensics-localization-controls">
                      <label>
                        Overlay opacity
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={overlayOpacity}
                          onChange={(e) => setOverlayOpacity(Number(e.target.value))}
                        />
                      </label>
                    </div>
                  </>
                ) : null}

                {localizationView === "heatmap" ? (
                  localization.heatmap_color_png_base64 || localization.heatmap_png_base64 ? (
                    <img
                      className="forensics-localization-image"
                      src={`data:image/png;base64,${String(
                        localization.heatmap_color_png_base64 || localization.heatmap_png_base64
                      )}`}
                      alt="Heatmap"
                      loading="lazy"
                    />
                  ) : (
                    <p>n/a</p>
                  )
                ) : null}

                {localizationView === "mask" ? (
                  localization.mask_color_png_base64 || localization.mask_png_base64 ? (
                    <img
                      className="forensics-localization-image"
                      src={`data:image/png;base64,${String(
                        localization.mask_color_png_base64 || localization.mask_png_base64
                      )}`}
                      alt="Mask"
                      loading="lazy"
                    />
                  ) : (
                    <p>n/a</p>
                  )
                ) : null}
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {ruleSummary.triggeredCount > 0 ? (
        <section className="section">
          <div className="card">
            <h2>Triggered Rules</h2>
            <p className="muted">
              {ruleSummary.triggeredCount} rules triggered
              {ruleSummary.libraryVersion ? ` · ${ruleSummary.libraryVersion}` : ""}
            </p>
            <div className="card-grid">
              {ruleSummary.triggered.slice(0, 12).map((rule, idx) => (
                <div key={idx} className="card">
                  <span className="tag">{String(rule.rule_id ?? "rule")}</span>
                  <h3>{String(rule.name ?? rule.rule_id ?? "Rule")}</h3>
                  <p>Strength: {String(rule.strength ?? "n/a")}</p>
                  <p>Category: {String(rule.category ?? "n/a")}</p>
                  {rule.notes ? <p className="muted">{String(rule.notes)}</p> : null}
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {timings ? (
        <section className="section">
          <div className="card">
            <h2>Timings (ms)</h2>
            <pre className="code-block">{JSON.stringify(timings, null, 2)}</pre>
          </div>
        </section>
      ) : null}

      {forensicsReport ? (
        <section className="section">
          <div className="card">
            <h2>Forensics Report</h2>
            <pre className="code-block">{JSON.stringify(forensicsReport, null, 2)}</pre>
          </div>
        </section>
      ) : null}

      {result ? (
        <section className="section">
          <div className="card">
            <h2>Raw Response</h2>
            <pre className="code-block">{JSON.stringify(result, null, 2)}</pre>
          </div>
        </section>
      ) : null}
    </div>
  );
}
