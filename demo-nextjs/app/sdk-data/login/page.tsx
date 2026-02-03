"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { getSdk, KBIO_ENV } from "../../lib/kbio";

export default function LoginPage() {
  const router = useRouter();
  const [loginMode, setLoginMode] = useState<"password" | "mpin">("password");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [mpin, setMpin] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");
  const [anomalousLabel, setAnomalousLabel] = useState<"na" | "true" | "false">("na");
  const [showLabelPanel, setShowLabelPanel] = useState(false);

  const labelState =
    anomalousLabel === "na" ? "idle" : anomalousLabel === "true" ? "error" : "clean";
  const labelValue = anomalousLabel === "na" ? null : anomalousLabel === "true";
  const labelText =
    anomalousLabel === "na" ? "NA" : anomalousLabel === "true" ? "True" : "False";

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatus("loading");
    setMessage("");

    try {
      if (loginMode === "mpin" && !/^\d{4}$/.test(mpin)) {
        throw new Error("MPIN must be exactly 4 digits");
      }
      const response = await fetch(`${KBIO_ENV.apiBaseUrl}/v1/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: loginMode === "password" ? username : null,
          password: loginMode === "password" ? password : null,
          phone_number: loginMode === "mpin" ? phoneNumber : null,
          mpin: loginMode === "mpin" ? mpin : null,
          org_code: KBIO_ENV.orgCode,
          workspace_code: KBIO_ENV.workspaceCode,
          anomalous_label: labelValue
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || "Login failed");
      }

      const payload = (await response.json()) as {
        user_id: number;
        user_uuid?: string;
        user_handle: string;
      };

      const sdk = getSdk();
      sdk.identify({
        user_id: payload.user_id,
        user_uuid: payload.user_uuid,
        user_handle: payload.user_handle || username || phoneNumber
      });
      window.localStorage.setItem("kbio_user_id", String(payload.user_id));
      if (payload.user_uuid) {
        window.localStorage.setItem("kbio_user_uuid", payload.user_uuid);
      }
      window.localStorage.setItem(
        "kbio_username",
        payload.user_handle || username || phoneNumber
      );

      setStatus("success");
      setMessage("Login complete. Identity linked to SDK.");
      window.setTimeout(() => {
        router.push("/sdk-data/dashboard");
      }, 600);
    } catch (error) {
      setStatus("error");
      setMessage((error as Error).message || "Login failed. Check credentials or backend.");
    }
  };

  return (
    <div className="page">
      <section className="hero">
        <div className="hero-grid">
          <div>
            <span className="badge">Login Scenario</span>
            <h1>Critical action capture for authentication.</h1>
            <p>
              This page is designed for single-event mode. Keyboard and pointer
              signals are buffered until the login action triggers a payload.
            </p>
            <div className="hero-actions">
              <Link className="btn ghost" href="/sdk-data/continuous-auth">
                Transmission Modes
              </Link>
              <Link className="btn ghost" href="/sdk-data/demo">
                Live Console
              </Link>
            </div>
          </div>
          <div className="signal-stack">
            <div className="signal-card">
              <strong>Mode</strong>
              <span>Single event payload on submit</span>
            </div>
            <div className="signal-card">
              <strong>Action ID</strong>
              <span>login_attempt</span>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <form className="form-card" id="login-form" onSubmit={handleSubmit}>
          <h2>Demo login form</h2>
          <div className="form-toggle">
            <button
              type="button"
              className={`toggle-pill ${loginMode === "password" ? "active" : ""}`}
              onClick={() => setLoginMode("password")}
            >
              Password Login
            </button>
            <button
              type="button"
              className={`toggle-pill ${loginMode === "mpin" ? "active" : ""}`}
              onClick={() => setLoginMode("mpin")}
            >
              Mobile MPIN Login
            </button>
          </div>
          <div className="form-grid">
            {loginMode === "password" ? (
              <>
                <div className="form-field">
                  <label className="field-label" htmlFor="username">
                    Username
                  </label>
                  <input
                    id="username"
                    name="username"
                    className="form-input"
                    placeholder="alex.smith"
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label className="field-label" htmlFor="password">
                    Password
                  </label>
                  <input
                    id="password"
                    className="form-input"
                    type="password"
                    placeholder="********"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                </div>
              </>
            ) : (
              <>
                <div className="form-field">
                  <label className="field-label" htmlFor="phoneNumber">
                    Phone number
                  </label>
                  <input
                    id="phoneNumber"
                    name="phoneNumber"
                    className="form-input"
                    placeholder="+1 555 0100"
                    value={phoneNumber}
                    onChange={(event) => setPhoneNumber(event.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label className="field-label" htmlFor="mpin">
                    MPIN (4 digits)
                  </label>
                  <input
                    id="mpin"
                    className="form-input"
                    type="password"
                    inputMode="numeric"
                    placeholder="••••"
                    value={mpin}
                    onChange={(event) => setMpin(event.target.value)}
                  />
                </div>
              </>
            )}
          </div>
          <div className="form-actions">
            <button id="login-btn" className="btn primary" type="submit">
              Login
            </button>
            <Link className="btn ghost" href="/sdk-data/dashboard">
              Skip to Dashboard
            </Link>
          </div>
          {status !== "idle" ? (
            <div className="notice">
              <strong>{status === "success" ? "Success" : "Status"}</strong>
              <p>{message}</p>
            </div>
          ) : null}
          <div className="label-flyout" data-open={showLabelPanel ? "true" : "false"}>
            <button
              type="button"
              className="label-trigger"
              aria-label="Dataset labeling"
              onClick={() => setShowLabelPanel((prev) => !prev)}
            >
              <span>DL</span>
            </button>
            <div className="label-panel" aria-hidden={!showLabelPanel}>
              <div className="label-panel-head">
                <span>Dataset labeling</span>
                <button
                  type="button"
                  className="label-panel-close"
                  onClick={() => setShowLabelPanel(false)}
                  aria-label="Close"
                >
                  ×
                </button>
              </div>
              <p className="label-hint">
                Internal dataset flag used to tune thresholds. Pick NA if unknown,
                True for anomalous sessions, False for normal sessions.
              </p>
              <div className="label-toggle">
                <span className="field-label">Label</span>
                <div className="label-buttons" role="group" aria-label="Dataset label">
                  {(["na", "true", "false"] as const).map((value) => (
                    <button
                      key={value}
                      type="button"
                      className="label-btn"
                      data-active={anomalousLabel === value ? "true" : "false"}
                      onClick={() => setAnomalousLabel(value)}
                    >
                      {value === "na" ? "NA" : value === "true" ? "True" : "False"}
                    </button>
                  ))}
                </div>
              </div>
              <div className="checkbox-meta">
                <span className="status-pill" data-state={labelState}>
                  {labelText}
                </span>
                <span className="checkbox-hint">
                  Dataset label only (NA = unknown, True = anomalous, False = normal).
                </span>
              </div>
            </div>
          </div>
        </form>
      </section>
    </div>
  );
}
