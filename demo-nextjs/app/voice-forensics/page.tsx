"use client";
import React, { useEffect, useState } from "react";
import { Mic } from "lucide-react";
import VoicePipelineResult from "./VoicePipelineResult";
const ORG_ID = "68ba0c00-234d-45b5-b3dd-8dc7fe0e7e39";
const WORKSPACE_ID = "90e6bc8c-bf35-49b3-b51c-38faa1f5b126";
const TOKEN = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIzODFlMzZiNC01MGFjLTQzNmQtYTQyYy1hYTkzNGJlYzExN2QiLCJpYXQiOjE3NzAyMTIyMjIsImV4cCI6MTc3MDIzMDIyMiwiZGV2aWNlIjp7InR5cGUiOiJicm93c2VyIiwib3MiOiJsaW51eCJ9LCJwZXJtaXNzaW9ucyI6eyJwbGF0Zm9ybSI6e319fQ.Ayb72oOvL8Yk_fjHCscwFyjYTN1uBqKNlvpmamB-a-0";

type Policy = {
  id: string;
  policy_name: string;
  policy_description: string;
  conditions?: Record<string, any>;
  decision_logic?: Record<string, any>;
  output_formatter?: Record<string, any>;
  is_active?: boolean;
  version?: number;
  org_id?: string;
  workspace_id?: string;
};

export default function VoiceForensicsPage() {
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [error, setError] = useState<string | null>(null);
  // Multi-select state
  const [selectedPolicyIds, setSelectedPolicyIds] = useState<string[]>([]);
  // For file input (file picker)
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  // Loader state
  const [loading, setLoading] = useState(false);
  // UI hint message
  const [uploadHint, setUploadHint] = useState<string | null>(null);
  // Response states
  const [simulationId, setSimulationId] = useState<string | null>(null);
  const [pipelineResult, setPipelineResult] = useState<any>(null);

  useEffect(() => {
    const url = `http://localhost:8000/api/v2/voice-policies?org_id=${encodeURIComponent(ORG_ID)}&workspace_id=${encodeURIComponent(WORKSPACE_ID)}`;
    fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        "Content-Type": "application/json"
      }
    })
      .then(response => {
        if (!response.ok) throw new Error("Failed to fetch policies");
        return response.json();
      })
      .then((data: Policy[]) => setPolicies(Array.isArray(data) ? data : []))
      .catch(err => setError(err.message));
  }, []);

  // Select/deselect logic for multi-select
  const handleSelectPolicy = (id: string) => {
    setSelectedPolicyIds(prev => 
      prev.includes(id) ? prev.filter(pid => pid !== id) : [...prev, id]
    );
    setUploadHint(null); // Reset hint if cards are interacted with
  };

  // File input handler
  const handleAudioChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setAudioFile(file);
    setUploadHint(null); // Reset hint on file selection
    // After picking, optionally start upload right away if policies picked
    // Otherwise, wait for explicit button click
    // Uncomment/modify below if you prefer automatic upload after pick:
    // if (file && selectedPolicyIds.length > 0) handleUploadAndRun();
  };

  // Upload handler (triggers both endpoints)
  const handleUploadAndRun = async () => {
    // If no policies selected, show hint message below button
    if (selectedPolicyIds.length === 0) {
      setUploadHint("First select signals to run");
      return;
    }
    // If no file picked, trigger hidden file input
    if (!audioFile) {
      setUploadHint(null); // Remove any previous hint
      fileInputRef.current?.click();
      return;
    }
    setError(null);
    setLoading(true);
    setPipelineResult(null);
    setSimulationId(null);

    // 1. Upload audio
    try {
      if (!audioFile) throw new Error("Please select a WAV file.");
      // Don't check policies here: handled above

      // Prepare form-data
      const formData = new FormData();
      formData.append('file', audioFile);
      formData.append('org_id', ORG_ID);
      formData.append('workspace_id', WORKSPACE_ID);
      // Suit ID as specified
      formData.append('suit_id', "7fb601e4-5076-4d4a-b100-a0a4616e7f68");

      const uploadResp = await fetch("http://localhost:8000/blob/upload-audio", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${TOKEN}`,
        },
        body: formData
      });

      if (!uploadResp.ok) throw new Error("Audio upload failed.");
      const uploadData = await uploadResp.json();
      const simId = uploadData.simulation_id;
      setSimulationId(simId);

      // 2. Trigger pipeline endpoint
      const runPipelineResp = await fetch("http://localhost:8000/api/v2/system-pipeline/run", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          simulation_id: simId,
          policy_ids: selectedPolicyIds,
        }),
      });

      if (!runPipelineResp.ok) throw new Error("Pipeline run failed.");
      const pipelineData = await runPipelineResp.json();
      setPipelineResult(pipelineData);

    } catch (err: any) {
      setError(err.message || "Unknown error");
    }
    setLoading(false);
  };

  // Modal close handler (disable, can remove - modal view replaced by selection)
  // const handleCloseModal = () => setSelectedPolicy(null);

  return (
    <>
      <style>
        {`
          @keyframes blinkGreen {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.15; }
          }
          .no-scrollbar {
            scrollbar-width: none;
          }
          .no-scrollbar::-webkit-scrollbar {
            display: none;
          }
        `}
      </style>
      <main className="container">

        <section className="hero voice-forensics-hero">
          <div className="hero-grid" style={{ alignItems: "center" }}>
            <div>
              <span className="badge">Voice Forensics</span>
              <h1>Voice Forensics</h1>
              <p>
                Upload a voice file to evaluate speech for patterns, anomalies, and signs of fraud. Advanced AI analyzes audio to reveal behavioral signals and risks in conversations.
              </p>
              <div className="hero-actions">
                <span className="pill">Pattern analysis</span>
                <span className="pill">Fraud detection</span>
                <span className="pill">Escalation signals</span>
              </div>
            </div>
<div className="waveform-visual" style={{ minWidth: 340, maxWidth: 400, display: "flex", alignItems: "center", justifyContent: "center", marginLeft: "10rem" }}>
              {/* Animated SVG waveform - visually matches sample screenshot */}
              <svg width="360" height="110" viewBox="0 0 360 110">
                <defs>
                  <linearGradient id="waveGrad" x1="0%" y1="50%" x2="100%" y2="50%">
                    <stop offset="0%" stopColor="#ed820f" stopOpacity="1" />
                    <stop offset="100%" stopColor="#ed820f" stopOpacity="1" />
                  </linearGradient>
                  <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
                    <feGaussianBlur stdDeviation="7" result="coloredBlur"/>
                    <feMerge>
                      <feMergeNode in="coloredBlur"/>
                      <feMergeNode in="SourceGraphic"/>
                    </feMerge>
                  </filter>
                </defs>
                {Array.from({ length: 45 }).map((_, idx) => {
                  // Animate bars up/down with sine + random component (looped)
const x = 8 * idx + 16;
                  const barHeight = 18 + Math.abs(Math.sin((Date.now()/850 + idx) * 0.17)) * (50 + (idx % 13) * 8);
                  return (
                    <rect
                      key={idx}
                      x={x}
                      y={55 - barHeight / 2}
                      width="5"
                      height={barHeight}
                      rx="3.5"
                      fill="url(#waveGrad)"
                      filter="url(#glow)"
                    >
                      <animate
                        attributeName="height"
                        values={`18;${barHeight};18`}
                        dur={`${1.3 + (idx % 9) * 0.08}s`}
                        repeatCount="indefinite"
                      />
                      <animate
                        attributeName="y"
                        values={`55;${55 - barHeight / 2};55`}
                        dur={`${1.3 + (idx % 9) * 0.08}s`}
                        repeatCount="indefinite"
                      />
                    </rect>
                  );
                })}
                {/* Horizontal line through center */}
                <rect x="0" y="54.5" width="360" height="2.2" rx="1.1" fill="#f0730c" filter="url(#glow)" opacity="0.98" />
              </svg>
            </div>
          </div>
        </section>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "1.25rem" }}>
          {/* Left: Voice Signals label + description */}
          <div style={{ display: "flex", flexDirection: "column", marginTop: "2rem" }}>
            <span style={{ fontWeight: 900, fontSize: "1.8rem", color: "#d7d5c5", letterSpacing: "0.06em" }}>
              Voice Signals
            </span>
            <span style={{ marginTop: "0.45rem", color: "#cfd5db", fontSize: "1.08rem", fontWeight: 500 }}>
              This is the Voice Forensics page. Select policies, then upload a voice file to run the scenario.
            </span>
          </div>
          {/* Upload section only appears if policies are selected */}
          <div style={{ marginTop: "2rem" }}>
            {/* Hidden file input, only shown programmatically */}
            <input
              type="file"
              accept=".wav,audio/wav,audio/x-wav"
              onChange={handleAudioChange}
              ref={fileInputRef}
              style={{ display: "none" }} // Hide input
              disabled={loading}
            />
            {/* Button triggers file picker if no file, otherwise runs upload */}
<button
  onClick={handleUploadAndRun}
  disabled={loading}
  className="btn primary upload-run-btn"
>
  {loading ? (
    <>
      <span className="upload-spinner" aria-label="Loading" />
      Uploading...
    </>
  ) : audioFile ? (
    <>Upload "{audioFile.name}" & Run</>
  ) : (
    <>Upload Voice & Run</>
  )}
</button>
            {/* Hint message when trying to upload with no policies selected */}
            {uploadHint && (
              <div style={{ color: "#ff6767", marginTop: "0.65rem", fontWeight: 500, fontSize: "1em" }}>
                {uploadHint}
              </div>
            )}
          </div>
          {/* Show chosen file info */}
          
        </div>
        {policies.length > 0 && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, 1fr)",
              gap: "1rem",
              marginBottom: "2rem"
            }}
          >
            {policies.map((policy: Policy) => {
              const selected = selectedPolicyIds.includes(policy.id);
              return (
                <div
                  key={policy.id}
                  style={{
                    position: "relative",
                    border: selected ? "2.5px solid #edddc0" : "1px solid #ccc",
                    borderRadius: "8px",
                    padding: "1rem",
                    background: selected ? "#2d3348" : "#23293a",
                    color: "#fff",
                    boxShadow: selected
                      ? "0 4px 20px rgba(26,210,255,0.14)"
                      : "0 2px 6px rgba(0,0,0,0.08)",
                    overflow: "hidden",
                    cursor: loading ? "not-allowed" : "pointer",
                    transition: "border 150ms, background 150ms",
                  }}
                  title={selected ? "Selected for pipeline" : "Click to select"}
                  onClick={() =>
                    !loading && handleSelectPolicy(policy.id)
                  }
                >
                  {/* Blinking green dot (top-right) */}
                  <span
                    style={{
                      position: "absolute",
                      top: "0.75rem",
                      right: "0.75rem",
                      width: "14px",
                      height: "14px",
                      borderRadius: "50%",
                      backgroundColor: "#37ff37",
                      boxShadow: "0 0 8px #37ff37bf",
                      animation: "blinkGreen 1s infinite"
                    }}
                  />
                  {/* Mic Icon + Title */}
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
<span style={{ display: "inline-flex", alignItems: "center", marginLeft: "0.1rem" }}>
  <Mic size={22} color="#1ad2ff" />
</span>
                    <h3 style={{ margin: "0 0 0.25rem 0", fontWeight: 700 }}>{policy.policy_name}</h3>
                  </div>
                  <p style={{ margin: 0, color: "#d3d3d3" }}>{policy.policy_description}</p>
                  {selected && (
                    <span style={{
                      position: "absolute",
                      bottom: "0.75rem",
                      right: "0.75rem",
                      background: "#1ad2ff",
                      color: "#23293a",
                      fontWeight: 700,
                      fontSize: "0.95em",
                      borderRadius: "4px",
                      padding: "2px 9px",
                      boxShadow: "0 1px 8px #1ad2ff55",
                    }}>
                      Selected
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
        {error && (
          <div style={{ color: "red" }}>
            <strong>Error:</strong> {error}
          </div>
        )}
        
        {pipelineResult && (
          <VoicePipelineResult response={pipelineResult} />
        )}
      
        {/* Expand with more voice-related features as needed */}
      </main>
    </>
  );
}
