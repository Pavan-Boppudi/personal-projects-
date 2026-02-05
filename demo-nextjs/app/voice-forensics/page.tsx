"use client";
import React, { useEffect, useState } from "react";
import { Mic, Eye } from "lucide-react";


const ORG_ID = "68ba0c00-234d-45b5-b3dd-8dc7fe0e7e39";
const WORKSPACE_ID = "90e6bc8c-bf35-49b3-b51c-38faa1f5b126";
const TOKEN = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIzODFlMzZiNC01MGFjLTQzNmQtYTQyYy1hYTkzNGJlYzExN2QiLCJpYXQiOjE3NzAyNjIxOTYsImV4cCI6MTc3MDI4MDE5NiwiZGV2aWNlIjp7InR5cGUiOiJicm93c2VyIiwib3MiOiJsaW51eCJ9LCJwZXJtaXNzaW9ucyI6eyJwbGF0Zm9ybSI6e319fQ.l1E6HnFSo_kEOi3y2NZF742x92l7Hv-9UEeyCN9tDKM";
// const BASE_URL = "http://localhost:8000";
const BASE_URL = "https://kp-v2-be-dev1.kreesalis.com";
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
  const [policiesLoading, setPoliciesLoading] = useState(true);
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
  // Which policy to show details for
  const [expandedPolicyId, setExpandedPolicyId] = useState<string | null>(null);

  // Show/hide signal cards
  const [showSignalCards, setShowSignalCards] = useState(true);

  useEffect(() => {
    const url = `${BASE_URL}/api/v2/voice-policies?org_id=${encodeURIComponent(ORG_ID)}&workspace_id=${encodeURIComponent(WORKSPACE_ID)}`;
    setPoliciesLoading(true);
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
      .catch(err => setError(err.message))
      .finally(() => setPoliciesLoading(false));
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
    // Upload will be automatically triggered via useEffect after state updates.
  };

    // Upload handler (triggers both endpoints)
    const handleUploadAndRun = async () => {
      // If no file picked, do nothing.
      if (!audioFile) {
        setUploadHint(null);
        return;
      }
      setError(null);
      setLoading(true);
      setPipelineResult(null);
      setSimulationId(null);

      // 1. Upload audio
      try {
        if (!audioFile) throw new Error("Please select a WAV file.");

        // Prepare form-data
        const formData = new FormData();
        formData.append('file', audioFile);
        formData.append('org_id', ORG_ID);
        formData.append('workspace_id', WORKSPACE_ID);
        formData.append('suit_id', "7fb601e4-5076-4d4a-b100-a0a4616e7f68");

        const uploadResp = await fetch(`${BASE_URL}/blob/upload-audio`, {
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
        // If no signals selected, send ALL policy ids to backend
        const usedPolicyIds = selectedPolicyIds.length > 0
          ? selectedPolicyIds
          : policies.map(policy => policy.id);

        const runPipelineResp = await fetch(`${BASE_URL}/api/v2/system-pipeline/run`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${TOKEN}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            simulation_id: simId,
            policy_ids: usedPolicyIds,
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

  // Auto-trigger upload/run when audioFile is set and not loading.
  React.useEffect(() => {
    if (audioFile && !loading) {
      handleUploadAndRun();
    }
    // Only run when audioFile or loading changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audioFile]);

  // Collapse signal cards after receiving a response
  useEffect(() => {
    if (pipelineResult) {
      setShowSignalCards(false);
    }
  }, [pipelineResult]);
  
  // Remove full-page loading block so loading is only shown inside the signal card grid section.

  return (
    <>
      <style>
        {`
          @keyframes blinkGreen {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.15; }
          }
          /* Custom Scrollbar Styling */
          .custom-scrollbar {
            scrollbar-width: thin;
            scrollbar-color: #4b637d transparent;
          }
          .custom-scrollbar::-webkit-scrollbar {
            width: 6px;
          }
          .custom-scrollbar::-webkit-scrollbar-thumb {
            background: #4b637d;
            border-radius: 4px;
          }
          .custom-scrollbar::-webkit-scrollbar-track {
            background: transparent;
          }
          /* Force MUI DataGrid header row/cells to table color */
          .MuiDataGrid-columnHeaders, .MuiDataGrid-columnHeader {
            background-color: #23293a !important;
            color: #ffeeca !important;
            border-bottom: none !important;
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
              This is the Voice Forensics page. Select policies, then upload a voice file to run the scenario.<br />
              <span style={{ display: "block", marginTop: "0.30em", fontSize: "0.83rem", color: "#b1bbc5", fontWeight: 500 }}>
                <b>Tip:</b> You can select multiple signals to analyze together in a single run for comprehensive results.
              </span>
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
              onClick={() => {
                if (!audioFile && fileInputRef.current) {
                  fileInputRef.current.click();
                }
                // Do nothing if file is selected, since it auto-uploads.
              }}
              disabled={loading}
              className="btn primary upload-run-btn"
            >
              {loading ? (
                <>
                  {/* Round animated spinner */}
                  <span
                    style={{
                      display: "inline-block",
                      verticalAlign: "middle",
                      marginRight: "0.62em",
                      width: "22px",
                      height: "22px",
                    }}
                  >
                    <svg
                      width="22"
                      height="22"
                      viewBox="0 0 22 22"
                      xmlns="http://www.w3.org/2000/svg"
                      style={{
                        display: "block",
                        animation: "spin-loader 1s linear infinite"
                      }}
                    >
                      <circle
                        cx="11"
                        cy="11"
                        r="8"
                        stroke="#ffeeca"
                        strokeWidth="3"
                        fill="none"
                        strokeDasharray="34"
                        strokeDashoffset="11"
                        opacity="0.98"
                      />
                    </svg>
                    {/* Add the animation keyframes for the spinner */}
                    <style>
                      {`
                        @keyframes spin-loader {
                          0% { transform: rotate(0deg); }
                          100% { transform: rotate(360deg); }
                        }
                        svg[style*="spin-loader"] {
                          animation: spin-loader 1s linear infinite;
                        }
                      `}
                    </style>
                  </span>
                  <span style={{ verticalAlign: "middle" }}>Uploading...</span>
                </>
              ) : audioFile ? (
                <>Upload "{audioFile.name}" & Run</>
              ) : (
                <>Upload Voice & Run</>
              )}
            </button>
{/* Add Signals toggle button below upload, but show only after response. */}
{pipelineResult && (
  <div style={{ marginTop: "1.3rem", textAlign: "center" }}>
<button
  type="button"
  className="btn primary upload-run-btn"
  style={{
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "0.62em"
  }}
  onClick={() => setShowSignalCards(v => !v)}
>
  <svg width="20" height="20" style={{marginRight:"4px",verticalAlign:"middle"}} viewBox="0 0 22 22" xmlns="http://www.w3.org/2000/svg"><g>
    <rect x="3" y="11" width="2.1" height="6" rx="1.05" fill="#ffeeca" />
    <rect x="7.2" y="7" width="2.1" height="9" rx="1" fill="#ffeeca" />
    <rect x="11.5" y="4" width="2.1" height="12" rx="1" fill="#ffeeca" />
    <rect x="15.8" y="9" width="2.1" height="7" rx="1" fill="#ffeeca" />
  </g></svg>
  {showSignalCards ? "Close Signals" : "Signals"}
</button>
  </div>
)}
          </div>
          {/* Show chosen file info */}

        </div>
        {/* Signal Cards Section - Conditionally render */}
        {showSignalCards && (
          <div style={{ marginBottom: "2rem" }}>
            {policiesLoading ? (
              <div style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                height: "80px"
              }}>
                <span style={{
                  fontWeight: 500,
                  fontSize: "1.1rem",
                  color: "#ffeeca",
                  textAlign: "center"
                }}>
                  Loading signals...
                </span>
              </div>
            ) : (
              policies.length > 0 && (
                <div
                  className="no-scrollbar"
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(3, 1fr)",
                    gap: "1rem",
                    marginBottom: "2rem",
                    overflowX: "auto",
                    paddingBottom: ".6rem",
                    maxWidth: "100%",
                    width: "100vw",
                  }}
                >
                  {/* ... signal card rendering (unchanged) ... */}
                  {policies.map((policy: Policy) => {
                    const selected = selectedPolicyIds.includes(policy.id);
                    return (
                      <div
                        key={policy.id}
                        style={{
                          position: "relative",
                          border: selected ? "2.5px solid #edddc0" : "1px solid #ccc",
                          borderRadius: "8px",
                          padding: "1.25rem 1.08rem",
                          background: selected ? "#2d3348" : "#23293a",
                          color: "#fff",
                          boxShadow: selected
                            ? "0 4px 20px rgba(26,210,255,0.14)"
                            : "0 2px 6px rgba(0,0,0,0.08)",
                          overflow: "hidden",
                          cursor: loading ? "not-allowed" : "pointer",
                          transition: "border 150ms, background 150ms",
                          minHeight: "130px",
                          minWidth: "325px",
                          maxWidth: "390px",
                        }}
                        title={selected ? "Selected for pipeline" : "Click to select"}
                        onClick={() => !loading && handleSelectPolicy(policy.id)}
                      >
                        {/* Mic Icon + Title */}
                        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                          <span style={{ display: "inline-flex", alignItems: "center", marginLeft: "0.1rem" }}>
                            <Mic size={22} color="#1ad2ff" />
                          </span>
                          <h3 style={{ margin: "0 0 0.25rem 0", fontWeight: 700 }}>{policy.policy_name}</h3>
                        </div>
                        <p style={{ margin: 0, color: "#d3d3d3" }}>{policy.policy_description}</p>
                        {/* Eye Icon Button (shows details in modal) */}
                        <button
                          type="button"
                          style={{
                            position: "absolute",
                            bottom: selected ? "2.3rem" : "0.75rem",
                            right: "0.85rem",
                            background: "none",
                            border: "none",
                            outline: "none",
                            cursor: "pointer",
                            padding: 0,
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            setExpandedPolicyId(policy.id);
                          }}
                          aria-label="Show Details"
                          title="Show Details"
                        >
                          {/* Lucide Eye Icon */}
                          <Eye size={26} color="#9ae8fa" stroke="#53b6d7" strokeWidth={1} />
                        </button>
                        {/* Selected badge */}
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

{expandedPolicyId ? (() => {
  const modalPolicy = policies.find(p => p.id === expandedPolicyId);
  if (!modalPolicy) return null;
  return (
    <div style={{
      position: "fixed",
      top: 0,
      left: 0,
      width: "100vw",
      height: "100vh",
      background: "rgba(19,31,41,0.65)",
      zIndex: 9999,
      display: "flex",
      alignItems: "center",
      justifyContent: "center"
    }}
      onClick={() => setExpandedPolicyId(null)}
      tabIndex={-1}
      aria-modal="true"
      role="dialog"
    >
      <div
        style={{
          minWidth: "340px",
          maxWidth: "480px",
          background: "#222c3a",
          borderRadius: "18px",
          boxShadow: "0 8px 46px 0 rgba(64, 190, 220, 0.21)",
          padding: "2.2rem 2.1rem 1.65rem",
          position: "relative"
        }}
        onClick={e => e.stopPropagation()}
      >
        <div style={{
          marginBottom: "0.85rem",
          fontWeight: 800,
          fontSize: "1.18em",
          color: "#8addff",
          letterSpacing: "0.02em"
        }}>
          Signal Details
        </div>
        <div style={{ marginBottom: "0.44em" }}><b>Name:</b> {modalPolicy.policy_name}</div>
        <div style={{ marginBottom: "0.44em" }}><b>Description:</b> {modalPolicy.policy_description}</div>
        {modalPolicy.version !== undefined && <div style={{ marginBottom: "0.44em" }}><b>Version:</b> {modalPolicy.version}</div>}
        <div style={{ marginBottom: "0.44em" }}><b>Active:</b> {modalPolicy.is_active ? "Yes" : "No"}</div>
        {modalPolicy.conditions && (
          <div style={{ marginBottom: "0.44em" }}>
            <b>Conditions:</b>
            <pre style={{
              background: "#26344a",
              color: "#e8f7ff",
              fontSize: "0.92em",
              padding: "0.37em 0.63em",
              borderRadius: "5px",
              overflowX: "auto"
            }}>
              {JSON.stringify(modalPolicy.conditions, null, 2)}
            </pre>
          </div>
        )}
        {modalPolicy.decision_logic && (
          <div style={{ marginBottom: "0.44em" }}>
            <b>Decision Logic:</b>
            <pre style={{
              background: "#26344a",
              color: "#e8f7ff",
              fontSize: "0.92em",
              padding: "0.37em 0.63em",
              borderRadius: "5px",
              overflowX: "auto"
            }}>
              {JSON.stringify(modalPolicy.decision_logic, null, 2)}
            </pre>
          </div>
        )}
        {modalPolicy.output_formatter && (
          <div style={{ marginBottom: "0.44em" }}>
            <b>Output Formatter:</b>
            <pre
              className="no-scrollbar"
              style={{
                background: "#26344a",
                color: "#e8f7ff",
                fontSize: "0.92em",
                padding: "0.37em 0.63em",
                borderRadius: "5px",
                overflowX: "auto"
              }}>
              {JSON.stringify(modalPolicy.output_formatter, null, 2)}
            </pre>
          </div>
        )}
        <button
          type="button"
          style={{
            position: "absolute",
            top: "1rem",
            right: "1.08rem",
            background: "#2374b7",
            color: "#fff",
            fontWeight: 700,
            borderRadius: "4px",
            border: "none",
            padding: "0.33em 1.1em",
            cursor: "pointer",
            fontSize: "0.95em"
          }}
          onClick={() => setExpandedPolicyId(null)}
        >
          Close
        </button>
      </div>
    </div>
  );
})() : null}

                </div>
              )
            )}
          </div>
        )}
        {error && (
          <div style={{ color: "red" }}>
            <strong>Error:</strong> {error}
          </div>
        )}

        {/* Show pipeline result in professional tables */}
        {pipelineResult && (
          <section style={{ marginTop: "2.5rem" }}>
            <PipelineResultTables pipelineResult={pipelineResult} />
          </section>
        )}

        {/* Expand with more voice-related features as needed */}
      </main>
    </>
  );
}

// ------- MUI Tables for pipeline blocks ------- //

import { DataGrid, GridColDef } from "@mui/x-data-grid";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";

import SpeakerEmotionGraphs from "./SpeakerEmotionGraphs";

function PipelineResultTables({ pipelineResult }: { pipelineResult: any }) {
  // Defensive checks
  const stt = pipelineResult?.stages?.stt?.windows || [];
  const emotion = pipelineResult?.stages?.emotion?.segments || [];

  // File/meta summary
  const fileMeta = pipelineResult?.file_meta || null;
  const timing = pipelineResult?.timing || null;

  const hasSTT = Array.isArray(stt) && stt.length > 0;
  const hasEmotion = Array.isArray(emotion) && emotion.length > 0;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      {/* --- Professional analysis summary label --- */}
      <Typography
        sx={{
          
          mt: 2,
          fontWeight: 500,
          fontSize: "1rem",
          color: "#fff"
        }}
      >
        Below is a detailed analysis of your audio, including speech segments and behavioral signals extracted by advanced AI models.
      </Typography>

      {/* ---- Policy Decisions block (now above table) ---- */}
      {pipelineResult?.stages?.policy_decision?.decisions?.length > 0 && (
        <Box sx={{ mt: 4 }}>
          <Card sx={{ background: "#23293a", color: "#fff6d6" }}>
            <CardContent>
              <Typography variant="h6" sx={{ mb: 2, color: "#fa9200" }}>
                Policy Decisions
              </Typography>
              {pipelineResult.stages.policy_decision.decisions.map((decision: any, idx: number) => {
                const { policy_id, policy_name, matched, actions, reason } = decision;
                return (
                  <Box
                    key={idx}
                    sx={{
                      background: "#2d3348",
                      borderRadius: 2,
                      px: 2,
                      py: 1.5,
                      mb: 3,
                      border: "1px solid #fa920066",
                    }}
                  >
                    <Typography sx={{fontWeight: 700, fontSize: "1.12em", mb: .5, color: "#ffd97b"}}>
                      Policy: <span style={{ color: "#ffecb3" }}>{policy_name}</span>
                    </Typography>
                    <Typography sx={{mb: .65}}>
                      Matched: <span style={{ fontWeight: 500, color: matched ? "#20ff8c" : "#fd7e67"}}>
                        {matched ? "Yes" : "No"}
                      </span>
                    </Typography>
                    <Typography sx={{mb: .25, fontWeight: 700}}>Actions:</Typography>
                    {Array.isArray(actions) && actions.length > 0 ? (
                      <ul style={{margin: 0, paddingLeft: "1.5em"}}>
{actions.map((act: any, i: number) => (
  <li key={i} style={{marginBottom: ".25em"}}>
    <ul style={{listStyleType: "none", margin: 0, paddingLeft: 0}}>
      {Object.entries(act).map(([key, value]) => (
        <li key={key} style={{marginBottom: ".15em"}}>
          <span style={{color: "#ffd97b", fontWeight: 600}}>{key}:</span>{' '}
          <span style={{color: "#fcde87"}}>{String(value)}</span>
        </li>
      ))}
    </ul>
  </li>
))}
                      </ul>
                    ) : (
                      <Typography sx={{ml:1.5, color:"#d09398"}}>No actions</Typography>
                    )}
                    <Typography sx={{mt: 1, fontWeight: 700}}>Reason:</Typography>
                    <Typography sx={{ml:1.5, color:"#ffe2c0"}}>{reason}</Typography>
                  </Box>
                );
              })}
            </CardContent>
          </Card>
        </Box>
      )}

      {hasEmotion && (
        <>
          <Card sx={{ mt: 2, backgroundColor: "#23293a", color: "#fff6d6", boxShadow: "none", borderRadius: 2 }}>
            <CardContent>
              <Typography variant="h6" sx={{ mb: 1.5, color: "#ffeeca" }}>
                Emotion Analysis Segments
              </Typography>
              <div
                className="custom-scrollbar"
                style={{
                  maxHeight: "460px",
                  overflowY: "auto",
                  background: "#23293a",
                  borderRadius: "8px",
                  boxShadow: "0 0 18px 2px #181f28",
                }}
              >
                <DataGrid
                  rows={emotion.map((row: any, idx: number) => ({
                    id: idx,
                    speaker: row.speaker,
                    start: row.start,
                    end: row.end,
                    text: row.text,
                    emotion: row.emotion?.label || "",
confidence: typeof row.emotion?.confidence === "number"
                      ? `${Math.round(row.emotion.confidence * 100)}%`
                      : row.emotion?.confidence !== undefined && row.emotion?.confidence !== null
                        ? `${Math.round(Number(row.emotion.confidence) * 100)}%`
                        : "",
                  }))}
                  columns={emotionCols}
                  autoHeight={false}
                  initialState={{ pagination: { paginationModel: { pageSize: 20 }}}}
                  pageSizeOptions={[20]}
                  density="compact"
                  sx={{
                    backgroundColor: "#23293a",
                    color: "#fff6d6",
                    border: "none",
                    borderRadius: 2,
                    "& .MuiDataGrid-root": {
                      border: "none",
                      backgroundColor: "#23293a",
                    },
                    "& .MuiDataGrid-columnHeaders": {
                      backgroundColor: "#23293a",
                      color: "#ffeeca",
                      fontWeight: 700,
                      borderBottom: "none",
                    },
                    "& .MuiDataGrid-cell": {
                      color: "#fff6d6",
                      borderBottom: "none",
                    },
                    "& .MuiDataGrid-footerContainer": {
                      backgroundColor: "#23293a",
                      color: "#ffeeca",
                      borderTop: "none",
                    },
                    "& .MuiDataGrid-row": {
                      border: "none"
                    },
                    "& .MuiDataGrid-row:hover": {
                      backgroundColor: "#26324B",
                    },
                    "& .MuiDataGrid-columnSeparator": {
                      display: "none",
                    },
                    "& .MuiDataGrid-overlay": {
                      backgroundColor: "#23293a",
                    },
                    "& .MuiDataGrid-menu": {
                      backgroundColor: "#23293a",
                      color: "#fff6d6",
                    }
                  }}
                />
              </div>
              {/* Table card ends here */}
            </CardContent>
          </Card>
          {/* Emotion Confidence Graphs are now below the table card, as a separate section */}
          <SpeakerEmotionGraphs segments={emotion} style={{ marginTop: "2.5rem" }} />
        </>
      )}

      {!hasSTT && !hasEmotion && (
        <Typography sx={{ mt: 2, color: "text.secondary" }}>
          No STT or Emotion block data found in the response.
        </Typography>
      )}


      {(fileMeta || timing) && (
        <Box
          sx={{
            display: "flex",
            flexDirection: "row",
            gap: 3,
            mt: 4,
            width: "100%",
          }}
        >
{fileMeta && (
            <Card
              sx={{
                flex: 1,
                maxWidth: "50%",
                backgroundColor: "#23293a",
                color: "#ffeeca",
                boxShadow: "0 2px 18px rgba(26, 210, 255, 0.11)",
                borderRadius: 4,
                marginRight: 2,
                minWidth: 0,
                padding: "1.5rem 2rem",
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
              }}
            >
              <CardContent>
                <Typography
                  gutterBottom
                  variant="h6"
                  component="div"
                  sx={{
                    color: "#ffeeca",
                    fontWeight: 800,
                    fontSize: "1.35rem",
                    letterSpacing: "0.02em",
                    mb: 1.2,
                  }}
                >
                  File Information
                </Typography>
                <Typography variant="body2" sx={{ fontSize: "1.01em", mb: 0.3 }}>
                  Filename:{" "}
                  <b style={{ color: "#ffd600", fontWeight: 700 }}>{fileMeta.filename}</b>
                </Typography>
                <Typography variant="body2" sx={{ fontSize: "1.01em", mb: 0.3 }}>
                  Size:{" "}
                  <b style={{ color: "#ffd600", fontWeight: 700 }}>
                    {fileMeta.size_mb} MB
                  </b>{" "}
                  <span style={{ color: "#b4aeff" }}>
                    ({fileMeta.size_bytes} bytes)
                  </span>
                </Typography>
                <Typography variant="body2" sx={{ fontSize: "1.01em" }}>
                  Type: <b style={{ color: "#ffd600", fontWeight: 700 }}>{fileMeta.content_type}</b>
                </Typography>
              </CardContent>
            </Card>
          )}
{timing && (
            <Card
              sx={{
                flex: 1,
                maxWidth: "50%",
                backgroundColor: "#23293a",
                color: "#ffeeca",
                boxShadow: "0 2px 18px rgba(26, 210, 255, 0.11)",
                borderRadius: 4,
                marginLeft: 2,
                minWidth: 0,
                padding: "1.5rem 2rem",
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
              }}
            >
              <CardContent>
                <Typography
                  gutterBottom
                  variant="h6"
                  component="div"
                  sx={{
                    color: "#b2e7ff",
                    fontWeight: 800,
                    fontSize: "1.35rem",
                    letterSpacing: "0.02em",
                    mb: 1.2,
                  }}
                >
                  Processing Times
                </Typography>
                <Typography variant="body2" sx={{ fontSize: "1.01em", mb: 0.3 }}>
                  STT:{" "}
                  <b style={{ color: "#20ff8c", fontWeight: 700 }}>{timing.stt_sec}s</b>
                </Typography>
                <Typography variant="body2" sx={{ fontSize: "1.01em", mb: 0.3 }}>
                  Emotion:{" "}
                  <b style={{ color: "#ffecb3", fontWeight: 700 }}>{timing.emotion_sec}s</b>
                </Typography>
                <Typography variant="body2" sx={{ fontSize: "1.01em", mb: 0.3 }}>
                  LLM: <b style={{ color: "#b4aeff", fontWeight: 700 }}>{timing.llm_sec}s</b>
                </Typography>
                <Typography variant="body2" sx={{ fontSize: "1.01em" }}>
                  Total: <b style={{ color: "#ffd600", fontWeight: 700 }}>{timing.total_sec}s</b>
                </Typography>
              </CardContent>
            </Card>
          )}
        </Box>
      )}
    </Box>
  );
}

// Table column configs
const sttCols: GridColDef[] = [
  { 
    field: "speaker", 
    headerName: "Speaker", 
    width: 190,
    minWidth: 190,
    renderCell: (params) => `Speaker ${params.value}`,
  },
  { field: "start", headerName: "Start (s)", type: "number", width: 110 },
  { field: "end", headerName: "End (s)", type: "number", width: 110 },
  { field: "text", headerName: "Text", width: 650, flex: 1 },
];

const emotionCols: GridColDef[] = [
  { 
    field: "speaker", 
    headerName: "Speaker", 
    width: 190,
    minWidth: 190,
    renderCell: (params) => `Speaker ${params.value}`,
  },
  { field: "start", headerName: "Start (s)", type: "number", width: 100 },
  { field: "end", headerName: "End (s)", type: "number", width: 100 },
  { field: "text", headerName: "Text", width: 320, flex: 1 },
  { field: "emotion", headerName: "Emotion", width: 120 },
  {
    field: "confidence",
    headerName: "Confidence",
    type: "string",
    width: 120,
  },
];
// End of file.


