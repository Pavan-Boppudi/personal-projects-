"use client";

import { useEffect, useMemo, useState } from "react";

type DatasetInfo = {
  dataset_id: string;
  root: string;
  label_hint: string;
};

type DatasetListResponse = {
  datasets: DatasetInfo[];
};

type TreeEntry = {
  name: string;
  rel_path: string;
  size_bytes?: number;
  ext?: string;
};

type TreeResponse = {
  dataset_id: string;
  rel_path: string;
  dirs: TreeEntry[];
  files: TreeEntry[];
};

type ImagesResponse = {
  dataset_id: string;
  rel_path: string;
  files: TreeEntry[];
};

type TriggeredRule = {
  rule_id: string;
  category: string;
  reliability_class: string;
  strength: number;
  notes: string;
  regions?: Array<Record<string, unknown>> | null;
};

type AnalysisResponse = {
  dataset_id: string;
  rel_path: string;
  label: string;
  workflow_id: string;
  decision: {
    label: string;
    risk_score: number;
    rule_risk_score: number;
    model_score: number | null;
    evidence_grade: string;
    recommended_action: string;
    reason_codes: string[];
  } | null;
  rules: {
    triggered_rules: TriggeredRule[];
    coverage?: Record<string, unknown> | null;
  };
  pipeline: {
    steps: Array<{ name: string; ok: boolean; details: Record<string, any> }>;
    timings_ms?: Record<string, number>;
  };
  analysis: Record<string, any>;
  status?: string;
  error?: string;
};

type RunResponse = {
  dataset_id: string;
  rel_path: string;
  workflow_id: string;
  total: number;
  results: AnalysisResponse[];
};

function toDataUrl(base64: string | undefined | null) {
  if (!base64) return null;
  return `data:image/png;base64,${base64}`;
}

function formatBytes(size: number | undefined) {
  if (!size) return "";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(2)} MB`;
}

export default function DatasetExplorerPage() {
  const [activeDataset, setActiveDataset] = useState<DatasetInfo | null>({
    dataset_id: "image_datasets_root",
    root: "image_datasets",
    label_hint: "browse",
  });
  const [currentPath, setCurrentPath] = useState<string>("");
  const [tree, setTree] = useState<TreeResponse | null>(null);
  const [images, setImages] = useState<TreeEntry[]>([]);
  const [selectedFile, setSelectedFile] = useState<TreeEntry | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [runResults, setRunResults] = useState<AnalysisResponse[]>([]);
  const [selectedResult, setSelectedResult] = useState<AnalysisResponse | null>(null);
  const [maxImages, setMaxImages] = useState<number>(100);
  const [recursive, setRecursive] = useState<boolean>(true);
  const [loadingTree, setLoadingTree] = useState(false);
  const [loadingRun, setLoadingRun] = useState(false);
  const [loadingAnalyze, setLoadingAnalyze] = useState(false);
  const [loadingImages, setLoadingImages] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    fetch("/api/datasets")
      .then((res) => res.json())
      .then((data: DatasetListResponse) => {
        const root = data.datasets?.find((d) => d.dataset_id === "image_datasets_root");
        if (root) setActiveDataset(root);
      })
      .catch((err) => setError(err instanceof Error ? err.message : String(err)));
  }, []);

  useEffect(() => {
    if (!activeDataset) return;
    setCurrentPath("");
    setTree(null);
    setImages([]);
    setRunResults([]);
    setSelectedResult(null);
    setAnalysis(null);
    setSelectedFile(null);
    loadTree(activeDataset.dataset_id, "");
  }, [activeDataset]);

  async function loadTree(datasetId: string, relPath: string) {
    setLoadingTree(true);
    setError(null);
    try {
      const qs = relPath ? `?rel_path=${encodeURIComponent(relPath)}` : "";
      const resp = await fetch(`/api/datasets/${datasetId}/tree${qs}`);
      const payload = (await resp.json()) as TreeResponse;
      if (!resp.ok) {
        setError(JSON.stringify(payload, null, 2));
        return;
      }
      setTree(payload);
      setCurrentPath(payload.rel_path || "");
      setImages([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingTree(false);
    }
  }

  async function loadImages(datasetId: string, relPath: string) {
    setLoadingImages(true);
    setError(null);
    try {
      const qs = relPath ? `?rel_path=${encodeURIComponent(relPath)}` : "";
      const resp = await fetch(`/api/datasets/${datasetId}/images${qs}`);
      const payload = (await resp.json()) as ImagesResponse;
      if (!resp.ok) {
        setError(JSON.stringify(payload, null, 2));
        return;
      }
      setImages(payload.files || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingImages(false);
    }
  }

  async function analyzeFile(entry: TreeEntry) {
    if (!activeDataset) return;
    setSelectedFile(entry);
    setLoadingAnalyze(true);
    setError(null);
    try {
      const resp = await fetch(
        `/api/datasets/${activeDataset.dataset_id}/analyze?rel_path=${encodeURIComponent(entry.rel_path)}`
      );
      const payload = (await resp.json()) as AnalysisResponse;
      if (!resp.ok) {
        setError(JSON.stringify(payload, null, 2));
        return;
      }
      setAnalysis(payload);
      setSelectedResult(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingAnalyze(false);
    }
  }

  async function runFolder() {
    if (!activeDataset) return;
    setLoadingRun(true);
    setError(null);
    setRunResults([]);
    setSelectedResult(null);
    try {
      const qs = new URLSearchParams();
      if (currentPath) qs.set("rel_path", currentPath);
      qs.set("max_images", String(maxImages));
      qs.set("recursive", String(recursive));
      const resp = await fetch(`/api/datasets/${activeDataset.dataset_id}/run?${qs.toString()}`);
      const payload = (await resp.json()) as RunResponse;
      if (!resp.ok) {
        setError(JSON.stringify(payload, null, 2));
        return;
      }
      setRunResults(payload.results || []);
      if (payload.results?.length) {
        setSelectedResult(payload.results[0]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingRun(false);
    }
  }

  const breadcrumb = useMemo(() => {
    if (!currentPath) return [] as string[];
    return currentPath.split("/").filter(Boolean);
  }, [currentPath]);

  const selected = selectedResult ?? analysis;

  const stepsByName = useMemo(() => {
    const map: Record<string, any> = {};
    for (const step of selected?.pipeline?.steps || []) {
      map[step.name] = step.details;
    }
    return map;
  }, [selected]);

  const examination = stepsByName["examination_tools"] || {};
  const forensic = stepsByName["forensic_signals"] || {};
  const metadata = stepsByName["metadata_analysis"] || {};

  const selectedImageUrl = useMemo(() => {
    if (!activeDataset || !selected) return null;
    return `/api/datasets/${activeDataset.dataset_id}/image?rel_path=${encodeURIComponent(selected.rel_path)}`;
  }, [activeDataset, selected]);

  function getImageUrl(relPath: string) {
    if (!activeDataset) return null;
    return `/api/datasets/${activeDataset.dataset_id}/image?rel_path=${encodeURIComponent(relPath)}`;
  }

  function summarizeMetadata(details: any) {
    const items: string[] = [];
    if (details?.exif?.present) items.push("EXIF");
    if (details?.gps?.present) items.push("GPS");
    if (details?.c2pa?.present) items.push("C2PA");
    if (details?.jpeg_analysis?.quality_estimate != null) items.push(`Q${details.jpeg_analysis.quality_estimate}`);
    if (details?.icc_profile?.present) items.push("ICC");
    if (details?.strings?.png_text_has_ai_terms) items.push("PNG text");
    return items;
  }

  const metadataItems = useMemo(() => {
    const items: Array<{ label: string; value: string }> = [];
    const exif = metadata?.exif;
    if (exif?.present) {
      items.push({ label: "EXIF", value: "present" });
      if (exif.software) items.push({ label: "EXIF Software", value: String(exif.software) });
      if (exif.datetime) items.push({ label: "EXIF Date", value: String(exif.datetime) });
    }
    const gps = metadata?.gps;
    if (gps?.present) {
      items.push({
        label: "GPS",
        value: `${gps.lat?.toFixed?.(5) ?? gps.lat}, ${gps.lon?.toFixed?.(5) ?? gps.lon}`,
      });
    }
    const c2pa = metadata?.c2pa;
    if (c2pa?.present) items.push({ label: "C2PA", value: "present" });
    const jpeg = metadata?.jpeg_analysis;
    if (jpeg?.present) {
      if (jpeg.quality_estimate != null) items.push({ label: "JPEG quality", value: String(jpeg.quality_estimate) });
      if (jpeg.blockiness != null) items.push({ label: "JPEG blockiness", value: String(jpeg.blockiness.toFixed?.(3) ?? jpeg.blockiness) });
      if (jpeg.qtable_ratio_mean != null) items.push({ label: "JPEG qtable mean", value: String(jpeg.qtable_ratio_mean.toFixed?.(3) ?? jpeg.qtable_ratio_mean) });
      if (jpeg.qtable_ratio_std != null) items.push({ label: "JPEG qtable std", value: String(jpeg.qtable_ratio_std.toFixed?.(3) ?? jpeg.qtable_ratio_std) });
    }
    const icc = metadata?.icc_profile;
    if (icc?.present) items.push({ label: "ICC profile", value: "present" });
    const strings = metadata?.strings;
    if (strings?.png_text_has_ai_terms) items.push({ label: "PNG text", value: "AI terms present" });
    if (strings?.png_text_keys?.length) items.push({ label: "PNG text keys", value: strings.png_text_keys.join(", ") });
    return items;
  }, [metadata]);

  return (
    <main
      style={{
        minHeight: "100vh",
        padding: "2rem 2.25rem 3rem",
        fontFamily: "Space Grotesk, Sora, 'Helvetica Neue', Arial, sans-serif",
        color: "#e2e8f0",
        background:
          "radial-gradient(1200px 600px at 10% -10%, rgba(56,189,248,0.18), transparent 60%), radial-gradient(900px 500px at 90% 0%, rgba(34,197,94,0.12), transparent 55%), #0b0f1d",
      }}
    >
      <h1 style={{ fontSize: "2rem", fontWeight: 700, letterSpacing: "-0.02em", marginBottom: "0.25rem" }}>
        Dataset Explorer
      </h1>
      <p style={{ color: "#94a3b8", marginBottom: "1rem", maxWidth: "720px" }}>
        File browser over image_datasets. Drill into folders, then list images and run the pipeline.
      </p>

      {error ? (
        <div
          style={{
            background: "rgba(248,113,113,0.12)",
            border: "1px solid rgba(248,113,113,0.4)",
            padding: "0.75rem",
            borderRadius: 12,
            marginBottom: "1rem",
            color: "#fecaca",
          }}
        >
          {error}
        </div>
      ) : null}

      <section style={{ display: "flex", gap: "1rem", alignItems: "center", marginBottom: "1.25rem", flexWrap: "wrap" }}>
        <label style={{ fontSize: "0.9rem" }}>
          Max images
          <input
            type="number"
            min={1}
            max={5000}
            value={maxImages}
            onChange={(e) => setMaxImages(Number(e.target.value))}
            style={{
              marginLeft: "0.5rem",
              width: 90,
              background: "rgba(15,23,42,0.8)",
              color: "#e2e8f0",
              border: "1px solid rgba(148,163,184,0.35)",
              borderRadius: 10,
              padding: "0.35rem 0.6rem",
            }}
          />
        </label>
        <label style={{ fontSize: "0.9rem" }}>
          Recursive
          <input
            type="checkbox"
            checked={recursive}
            onChange={(e) => setRecursive(e.target.checked)}
            style={{ marginLeft: "0.5rem" }}
          />
        </label>
        <button
          onClick={runFolder}
          disabled={loadingRun || !activeDataset}
          style={{
            background: "linear-gradient(135deg, #22d3ee, #3b82f6)",
            border: "none",
            color: "#0b0f1d",
            fontWeight: 600,
            padding: "0.5rem 1rem",
            borderRadius: 999,
            cursor: "pointer",
            boxShadow: "0 12px 24px rgba(34,211,238,0.25)",
          }}
        >
          {loadingRun ? "Running…" : "Run folder"}
        </button>
      </section>

      <section style={{ display: "grid", gridTemplateColumns: "240px 260px 520px 1fr", gap: "1rem" }}>
        <div style={{ border: "1px solid rgba(148,163,184,0.2)", borderRadius: 16, overflow: "hidden", height: "70vh", background: "rgba(15,23,42,0.6)", backdropFilter: "blur(14px)", boxShadow: "0 20px 50px rgba(2,6,23,0.35)" }}>
          <div style={{ padding: "0.85rem 1rem", borderBottom: "1px solid rgba(148,163,184,0.2)", fontWeight: 600, fontSize: "0.95rem", color: "#e2e8f0" }}>
            Folders
          </div>
          <div style={{ padding: "0.5rem 0.75rem", borderBottom: "1px solid rgba(148,163,184,0.2)", fontSize: "0.85rem" }}>
            <div style={{ color: "#94a3b8" }}>Path</div>
            <div>
              <button
                onClick={() => activeDataset && loadTree(activeDataset.dataset_id, "")}
                style={{ marginRight: "0.25rem" }}
              >
                root
              </button>
              {breadcrumb.map((seg, idx) => {
                const rel = breadcrumb.slice(0, idx + 1).join("/");
                return (
                  <span key={rel}>
                    /{" "}
                    <button onClick={() => activeDataset && loadTree(activeDataset.dataset_id, rel)}>{seg}</button>
                  </span>
                );
              })}
            </div>
          </div>
          <div style={{ maxHeight: "calc(70vh - 110px)", overflowY: "auto" }}>
            {loadingTree ? <div style={{ padding: "1rem" }}>Loading…</div> : null}
            {(tree?.dirs || []).map((dir) => (
              <button
                key={dir.rel_path}
                onClick={() => activeDataset && loadTree(activeDataset.dataset_id, dir.rel_path)}
                style={{
                  width: "100%",
                  padding: "0.6rem 0.85rem",
                  textAlign: "left",
                  border: "none",
                  borderBottom: "1px solid rgba(148,163,184,0.12)",
                  background: "linear-gradient(135deg, rgba(59,130,246,0.08), rgba(34,197,94,0.08))",
                  color: "#e2e8f0",
                  cursor: "pointer",
                }}
              >
                📁 {dir.name}
              </button>
            ))}
          </div>
        </div>

        <div style={{ border: "1px solid rgba(148,163,184,0.2)", borderRadius: 16, overflow: "hidden", height: "70vh", background: "rgba(15,23,42,0.6)", backdropFilter: "blur(14px)", boxShadow: "0 20px 50px rgba(2,6,23,0.35)" }}>
          <div style={{ padding: "0.85rem 1rem", borderBottom: "1px solid rgba(148,163,184,0.2)", fontWeight: 600, fontSize: "0.95rem", color: "#e2e8f0" }}>
            Images in Folder
          </div>
          <div style={{ padding: "0.5rem 0.75rem", borderBottom: "1px solid rgba(148,163,184,0.2)" }}>
            <button
              onClick={() => activeDataset && loadImages(activeDataset.dataset_id, currentPath)}
              disabled={loadingImages || !activeDataset}
              style={{
                background: "linear-gradient(135deg, #22d3ee, #3b82f6)",
                border: "none",
                color: "#0b0f1d",
                fontWeight: 600,
                padding: "0.45rem 0.9rem",
                borderRadius: 999,
                cursor: "pointer",
                boxShadow: "0 10px 20px rgba(34,211,238,0.25)",
              }}
            >
              {loadingImages ? "Loading…" : "Show images"}
            </button>
          </div>
          <div style={{ maxHeight: "calc(70vh - 100px)", overflowY: "auto" }}>
            {(images || []).map((file) => (
              <button
                key={file.rel_path}
                onClick={() => analyzeFile(file)}
                style={{
                  width: "100%",
                  padding: "0.5rem 0.75rem",
                  textAlign: "left",
                  border: "none",
                  borderBottom: "1px solid rgba(148,163,184,0.12)",
                  background: selectedFile?.rel_path === file.rel_path ? "rgba(56,189,248,0.12)" : "transparent",
                  cursor: "pointer",
                }}
              >
                🖼️ {file.name}
                <div style={{ fontSize: "0.75rem", color: "#94a3b8" }}>{formatBytes(file.size_bytes)}</div>
              </button>
            ))}
          </div>
        </div>

        <div style={{ border: "1px solid rgba(148,163,184,0.2)", borderRadius: 16, overflow: "hidden", height: "70vh", background: "rgba(15,23,42,0.6)", backdropFilter: "blur(14px)", boxShadow: "0 20px 50px rgba(2,6,23,0.35)" }}>
          <div style={{ padding: "0.85rem 1rem", borderBottom: "1px solid rgba(148,163,184,0.2)", fontWeight: 600, fontSize: "0.95rem", color: "#e2e8f0" }}>
            Results
          </div>
          <div style={{ maxHeight: "calc(70vh - 52px)", overflowY: "auto", padding: "0.75rem" }}>
            {loadingRun ? <div>Processing…</div> : null}
            {!loadingRun && runResults.length === 0 ? (
              <div style={{ color: "#94a3b8" }}>Run a folder to see results.</div>
            ) : null}
            {runResults.map((res) => (
              <div
                key={res.rel_path}
                style={{
                  border: "1px solid rgba(148,163,184,0.2)",
                  borderRadius: 14,
                  padding: "0.9rem",
                  marginBottom: "0.75rem",
                  background: selectedResult?.rel_path === res.rel_path ? "rgba(59,130,246,0.18)" : "rgba(15,23,42,0.9)",
                  color: "#e2e8f0",
                  cursor: "pointer",
                  boxShadow: selectedResult?.rel_path === res.rel_path ? "0 10px 24px rgba(15, 23, 42, 0.3)" : "none",
                }}
                onClick={() => setSelectedResult(res)}
              >
                <div style={{ display: "grid", gridTemplateColumns: "90px 1fr", gap: "0.75rem" }}>
                  <div
                    style={{
                      width: 90,
                      height: 90,
                      borderRadius: 8,
                      background: "rgba(148,163,184,0.12)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      overflow: "hidden",
                    }}
                  >
                    {getImageUrl(res.rel_path) ? (
                      <img
                        src={getImageUrl(res.rel_path) ?? undefined}
                        alt={res.rel_path}
                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      />
                    ) : null}
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: "0.95rem" }}>{res.rel_path}</div>
                    <div style={{ fontSize: "0.9rem", color: "#cbd5f5" }}>
                      {res.label} · {res.status ?? "completed"}
                    </div>
                    <div style={{ marginTop: "0.35rem", fontSize: "0.95rem", color: "#e2e8f0" }}>
                      Risk: {res.decision?.risk_score ?? "—"} · {res.decision?.label ?? "—"}
                    </div>
                    {Array.isArray(res.pipeline?.steps) ? (
                      <div style={{ marginTop: "0.35rem", fontSize: "0.82rem", color: "#e2e8f0" }}>
                        {summarizeMetadata(
                          res.pipeline.steps.find((s) => s.name === "metadata_analysis")?.details
                        ).join(" · ") || "No metadata signals"}
                      </div>
                    ) : null}
                    <div style={{ marginTop: "0.5rem" }}>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedResult(res);
                          setShowModal(true);
                        }}
                        style={{
                          background: "rgba(148,163,184,0.15)",
                          border: "1px solid rgba(148,163,184,0.25)",
                          color: "#e2e8f0",
                          padding: "0.35rem 0.7rem",
                          borderRadius: 999,
                          cursor: "pointer",
                        }}
                      >
                        View full report
                      </button>
                    </div>
                  </div>
                </div>
                {res.error ? <div style={{ color: "#b00" }}>{res.error}</div> : null}
              </div>
            ))}
          </div>
        </div>

        <div style={{ border: "1px solid rgba(148,163,184,0.2)", borderRadius: 16, overflow: "hidden", height: "70vh", background: "rgba(15,23,42,0.6)", backdropFilter: "blur(14px)", boxShadow: "0 20px 50px rgba(2,6,23,0.35)" }}>
          <div style={{ padding: "0.85rem 1rem", borderBottom: "1px solid rgba(148,163,184,0.2)", fontWeight: 600, fontSize: "0.95rem", color: "#e2e8f0" }}>
            Details
          </div>
          <div style={{ maxHeight: "calc(70vh - 52px)", overflowY: "auto", padding: "0.75rem" }}>
            {!selected ? <div style={{ color: "#94a3b8" }}>Select a result to inspect.</div> : null}
            {selected ? (
              <div style={{ display: "grid", gap: "0.75rem" }}>
                <div style={{ fontSize: "0.85rem", color: "#94a3b8" }}>{selected.rel_path}</div>
                {selectedImageUrl ? (
                  <img
                    src={selectedImageUrl}
                    alt={selected.rel_path}
                    style={{ maxWidth: "100%", borderRadius: 6 }}
                  />
                ) : null}
                <div style={{ border: "1px solid #eee", borderRadius: 8, padding: "0.5rem" }}>
                  <div style={{ fontWeight: 600 }}>Decision</div>
                  <div>{selected.decision?.label ?? "—"}</div>
                  <div style={{ fontSize: "0.85rem", color: "#94a3b8" }}>
                    Risk: {selected.decision?.risk_score ?? "—"}
                  </div>
                  <div style={{ fontSize: "0.85rem", color: "#94a3b8" }}>
                    Evidence: {selected.decision?.evidence_grade ?? "—"}
                  </div>
                </div>

                <div style={{ border: "1px solid #eee", borderRadius: 8, padding: "0.5rem" }}>
                  <div style={{ fontWeight: 600 }}>Triggered Rules</div>
                  {(selected.rules?.triggered_rules || []).length === 0 ? (
                    <div style={{ color: "#94a3b8" }}>No rules triggered.</div>
                  ) : (
                    (selected.rules?.triggered_rules || []).map((rule) => (
                      <div key={rule.rule_id} style={{ fontSize: "0.8rem", marginTop: "0.35rem" }}>
                        <div style={{ fontWeight: 600 }}>{rule.rule_id}</div>
                        <div style={{ color: "#94a3b8" }}>{rule.notes}</div>
                      </div>
                    ))
                  )}
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem" }}>
                  {forensic?.error_level_analysis?.image_base64 ? (
                    <ArtifactCard
                      title="Error Level Analysis"
                      img={toDataUrl(forensic.error_level_analysis.image_base64)}
                    />
                  ) : null}
                  {forensic?.noise_analysis?.image_base64 ? (
                    <ArtifactCard title="Noise Residual" img={toDataUrl(forensic.noise_analysis.image_base64)} />
                  ) : null}
                  {forensic?.clone_detection?.heatmap_base64 ? (
                    <ArtifactCard title="Clone Detection" img={toDataUrl(forensic.clone_detection.heatmap_base64)} />
                  ) : null}
                  {forensic?.hidden_pixels?.visual_base64 ? (
                    <ArtifactCard title="Hidden Pixels" img={toDataUrl(forensic.hidden_pixels.visual_base64)} />
                  ) : null}
                  {examination?.luminance_gradient?.image_base64 ? (
                    <ArtifactCard
                      title="Luminance Gradient"
                      img={toDataUrl(examination.luminance_gradient.image_base64)}
                    />
                  ) : null}
                </div>

                <div style={{ border: "1px solid #e3e6ef", borderRadius: 8, padding: "0.6rem", background: "rgba(15,23,42,0.9)" }}>
                  <div style={{ fontWeight: 600 }}>Metadata</div>
                  {metadataItems.length === 0 ? (
                    <div style={{ fontSize: "0.85rem", color: "#64748b" }}>No metadata signals found.</div>
                  ) : (
                    <div style={{ display: "grid", gap: "0.35rem", marginTop: "0.35rem" }}>
                      {metadataItems.map((item) => (
                        <div key={item.label} style={{ fontSize: "0.85rem", color: "#e2e8f0" }}>
                          <strong>{item.label}:</strong> {item.value}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {showModal && selected ? (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(6, 10, 20, 0.72)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 50,
            padding: "2rem",
          }}
          onClick={() => setShowModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "min(1100px, 95vw)",
              maxHeight: "90vh",
              overflow: "auto",
              background: "#0b1020",
              color: "#e2e8f0",
              borderRadius: 16,
              border: "1px solid rgba(255,255,255,0.12)",
              boxShadow: "0 20px 60px rgba(0,0,0,0.45)",
              padding: "1.25rem",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ fontSize: "1.1rem", fontWeight: 700 }}>{selected.rel_path}</div>
                <div style={{ fontSize: "0.9rem", color: "#94a3b8" }}>
                  {selected.label} · {selected.status ?? "completed"} · {selected.workflow_id}
                </div>
              </div>
              <button onClick={() => setShowModal(false)}>Close</button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginTop: "1rem" }}>
              <div style={{ background: "#0f172a", borderRadius: 12, padding: "0.75rem" }}>
                <div style={{ fontWeight: 600, marginBottom: "0.5rem" }}>Image</div>
                {getImageUrl(selected.rel_path) ? (
                  <img
                    src={getImageUrl(selected.rel_path) ?? undefined}
                    alt={selected.rel_path}
                    style={{ width: "100%", borderRadius: 8 }}
                  />
                ) : null}
              </div>
              <div style={{ background: "#0f172a", borderRadius: 12, padding: "0.75rem" }}>
                <div style={{ fontWeight: 600, marginBottom: "0.5rem" }}>Decision</div>
                <div style={{ fontSize: "1rem" }}>{selected.decision?.label ?? "—"}</div>
                <div style={{ fontSize: "0.9rem", color: "#94a3b8" }}>
                  Risk: {selected.decision?.risk_score ?? "—"} · Evidence:{" "}
                  {selected.decision?.evidence_grade ?? "—"}
                </div>
                <div style={{ fontSize: "0.9rem", color: "#94a3b8" }}>
                  Rule risk: {selected.decision?.rule_risk_score ?? "—"} · Model score:{" "}
                  {selected.decision?.model_score ?? "—"}
                </div>
                <div style={{ marginTop: "0.5rem", fontSize: "0.85rem", color: "#cbd5f5" }}>
                  Reasons: {(selected.decision?.reason_codes || []).join(", ") || "—"}
                </div>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginTop: "1rem" }}>
              <div style={{ background: "#0f172a", borderRadius: 12, padding: "0.75rem" }}>
                <div style={{ fontWeight: 600, marginBottom: "0.5rem" }}>Triggered Rules</div>
                {(selected.rules?.triggered_rules || []).length === 0 ? (
                  <div style={{ color: "#94a3b8" }}>No rules triggered.</div>
                ) : (
                  (selected.rules?.triggered_rules || []).map((rule) => (
                    <div key={rule.rule_id} style={{ fontSize: "0.85rem", marginBottom: "0.5rem" }}>
                      <div style={{ fontWeight: 600 }}>{rule.rule_id}</div>
                      <div style={{ color: "#94a3b8" }}>
                        {rule.category} · {rule.reliability_class} · {rule.strength?.toFixed?.(2)}
                      </div>
                      <div style={{ color: "#cbd5f5" }}>{rule.notes}</div>
                    </div>
                  ))
                )}
              </div>
              <div style={{ background: "#0f172a", borderRadius: 12, padding: "0.75rem" }}>
                <div style={{ fontWeight: 600, marginBottom: "0.5rem" }}>Metadata Signals</div>
                {metadataItems.length === 0 ? (
                  <div style={{ color: "#94a3b8" }}>No metadata signals found.</div>
                ) : (
                  <div style={{ display: "grid", gap: "0.35rem" }}>
                    {metadataItems.map((item) => (
                      <div key={item.label} style={{ fontSize: "0.85rem", color: "#e2e8f0" }}>
                        <strong>{item.label}:</strong> {item.value}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div style={{ marginTop: "1rem" }}>
              <div style={{ fontWeight: 600, marginBottom: "0.5rem" }}>Artifacts</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "1rem" }}>
                {forensic?.error_level_analysis?.image_base64 ? (
                  <ArtifactCard title="Error Level Analysis" img={toDataUrl(forensic.error_level_analysis.image_base64)} />
                ) : null}
                {forensic?.noise_analysis?.image_base64 ? (
                  <ArtifactCard title="Noise Residual" img={toDataUrl(forensic.noise_analysis.image_base64)} />
                ) : null}
                {forensic?.clone_detection?.heatmap_base64 ? (
                  <ArtifactCard title="Clone Detection" img={toDataUrl(forensic.clone_detection.heatmap_base64)} />
                ) : null}
                {forensic?.hidden_pixels?.visual_base64 ? (
                  <ArtifactCard title="Hidden Pixels" img={toDataUrl(forensic.hidden_pixels.visual_base64)} />
                ) : null}
                {examination?.luminance_gradient?.image_base64 ? (
                  <ArtifactCard title="Luminance Gradient" img={toDataUrl(examination.luminance_gradient.image_base64)} />
                ) : null}
              </div>
            </div>

            <div style={{ marginTop: "1rem" }}>
              <div style={{ fontWeight: 600, marginBottom: "0.5rem" }}>Raw Output (collapsed)</div>
              <details>
                <summary style={{ cursor: "pointer", color: "#93c5fd" }}>Show JSON</summary>
                <pre style={{ whiteSpace: "pre-wrap" }}>{JSON.stringify(selected, null, 2)}</pre>
              </details>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}

function ArtifactCard({ title, img }: { title: string; img: string | null }) {
  if (!img) return null;
  return (
    <div style={{ border: "1px solid #eee", borderRadius: 8, padding: "0.5rem" }}>
      <div style={{ fontSize: "0.8rem", color: "#94a3b8", marginBottom: "0.35rem" }}>{title}</div>
      <img src={img} alt={title} style={{ width: "100%", borderRadius: 6 }} />
    </div>
  );
}
