"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { getSdk, KBIO_ENV } from "../../lib/kbio";

export default function SignupPage() {
  const QUESTION_OPTIONS = [
    "What was your first school?",
    "What is your favorite city?",
    "What is your childhood best friend’s name?",
    "What is the name of your first pet?",
    "What was the make of your first car?",
    "What street did you grow up on?"
  ];
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [mpin, setMpin] = useState("");
  const [mpinConfirm, setMpinConfirm] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [question1, setQuestion1] = useState(QUESTION_OPTIONS[0]);
  const [answer1, setAnswer1] = useState("");
  const [question2, setQuestion2] = useState(QUESTION_OPTIONS[1]);
  const [answer2, setAnswer2] = useState("");
  const [question3, setQuestion3] = useState(QUESTION_OPTIONS[2]);
  const [answer3, setAnswer3] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatus("loading");
    setMessage("");

    try {
      if (password !== passwordConfirm) {
        throw new Error("Passwords do not match");
      }
      if (!/^\d{4}$/.test(mpin)) {
        throw new Error("MPIN must be exactly 4 digits");
      }
      if (mpin !== mpinConfirm) {
        throw new Error("MPIN does not match");
      }
      const securityQuestions = [
        { question: question1.trim(), answer: answer1.trim() },
        { question: question2.trim(), answer: answer2.trim() },
        { question: question3.trim(), answer: answer3.trim() }
      ];
      if (securityQuestions.some((item) => !item.question || !item.answer)) {
        throw new Error("All security questions and answers are required");
      }

      const response = await fetch(`${KBIO_ENV.apiBaseUrl}/v1/auth/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username,
          password,
          password_confirm: passwordConfirm,
          email,
          phone_number: phoneNumber,
          mpin,
          mpin_confirm: mpinConfirm,
          security_questions: securityQuestions,
          org_code: KBIO_ENV.orgCode,
          workspace_code: KBIO_ENV.workspaceCode
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || "Signup failed");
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
        user_handle: payload.user_handle || username
      });
      window.localStorage.setItem("kbio_user_id", String(payload.user_id));
      if (payload.user_uuid) {
        window.localStorage.setItem("kbio_user_uuid", payload.user_uuid);
      }
      window.localStorage.setItem("kbio_username", payload.user_handle || username);

      setStatus("success");
      setMessage("Account created. Identity linked to SDK.");
      window.setTimeout(() => {
        router.push("/sdk-data/dashboard");
      }, 600);
    } catch (error) {
      setStatus("error");
      setMessage((error as Error).message || "Signup failed. Check the backend.");
    }
  };

  return (
    <div className="page">
      <section className="hero">
        <div className="hero-grid">
          <div>
            <span className="badge">Signup Scenario</span>
            <h1>Event-driven signup telemetry.</h1>
            <p>
              Collect behavioral biometrics before account creation and trigger a
              single-event payload when the form is submitted.
            </p>
            <div className="hero-actions">
              <Link className="btn ghost" href="/sdk-data/demo">
                Live Console
              </Link>
              <Link className="btn ghost" href="/sdk-data/features">
                Feature Matrix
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
              <span>signup_submit</span>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <form className="form-card signup-form" id="signup-form" onSubmit={handleSubmit}>
          <div className="signup-head">
            <div>
              <h2>Demo signup form</h2>
              <p>Modern onboarding with built-in security checkpoints.</p>
            </div>
            <div className="signup-steps">
              <span>Step 1</span>
              <span>Step 2</span>
              <span>Step 3</span>
            </div>
          </div>
          <div className="signup-grid">
            <div className="signup-card">
              <div className="signup-card-head">
                <span className="tag">Identity</span>
                <h3>Who you are</h3>
              </div>
              <div className="form-grid">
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
                  <label className="field-label" htmlFor="email">
                    Email
                  </label>
                  <input
                    id="email"
                    name="email"
                    className="form-input"
                    type="email"
                    placeholder="alex@domain.com"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                  />
                </div>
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
              </div>
            </div>
            <div className="signup-card">
              <div className="signup-card-head">
                <span className="tag">Credentials</span>
                <h3>Secure access</h3>
              </div>
              <div className="form-grid">
                <div className="form-row">
                  <div className="form-field">
                    <label className="field-label" htmlFor="mpin">
                      MPIN (4 digits)
                    </label>
                    <input
                      id="mpin"
                      name="mpin"
                      className="form-input"
                      type="password"
                      inputMode="numeric"
                      placeholder="••••"
                      value={mpin}
                      onChange={(event) => setMpin(event.target.value)}
                    />
                  </div>
                  <div className="form-field">
                    <label className="field-label" htmlFor="mpinConfirm">
                      Confirm MPIN
                    </label>
                    <input
                      id="mpinConfirm"
                      name="mpinConfirm"
                      className="form-input"
                      type="password"
                      inputMode="numeric"
                      placeholder="••••"
                      value={mpinConfirm}
                      onChange={(event) => setMpinConfirm(event.target.value)}
                    />
                  </div>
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
                <div className="form-field">
                  <label className="field-label" htmlFor="passwordConfirm">
                    Confirm password
                  </label>
                  <input
                    id="passwordConfirm"
                    className="form-input"
                    type="password"
                    placeholder="********"
                    value={passwordConfirm}
                    onChange={(event) => setPasswordConfirm(event.target.value)}
                  />
                </div>
              </div>
            </div>
            <div className="signup-card signup-card-wide">
              <div className="signup-card-head">
                <span className="tag">Verification</span>
                <h3>Security questions</h3>
              </div>
              <div className="question-grid">
                <div className="question-card">
                  <label className="field-label" htmlFor="question1">
                    Question 1
                  </label>
                  <select
                    id="question1"
                    className="form-select"
                    value={question1}
                    onChange={(event) => setQuestion1(event.target.value)}
                  >
                    {QUESTION_OPTIONS.map((option) => (
                      <option key={`q1-${option}`} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                  <label className="field-label" htmlFor="answer1">
                    Answer
                  </label>
                  <input
                    id="answer1"
                    className="form-input"
                    placeholder="Answer"
                    value={answer1}
                    onChange={(event) => setAnswer1(event.target.value)}
                  />
                </div>
                <div className="question-card">
                  <label className="field-label" htmlFor="question2">
                    Question 2
                  </label>
                  <select
                    id="question2"
                    className="form-select"
                    value={question2}
                    onChange={(event) => setQuestion2(event.target.value)}
                  >
                    {QUESTION_OPTIONS.map((option) => (
                      <option key={`q2-${option}`} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                  <label className="field-label" htmlFor="answer2">
                    Answer
                  </label>
                  <input
                    id="answer2"
                    className="form-input"
                    placeholder="Answer"
                    value={answer2}
                    onChange={(event) => setAnswer2(event.target.value)}
                  />
                </div>
                <div className="question-card">
                  <label className="field-label" htmlFor="question3">
                    Question 3
                  </label>
                  <select
                    id="question3"
                    className="form-select"
                    value={question3}
                    onChange={(event) => setQuestion3(event.target.value)}
                  >
                    {QUESTION_OPTIONS.map((option) => (
                      <option key={`q3-${option}`} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                  <label className="field-label" htmlFor="answer3">
                    Answer
                  </label>
                  <input
                    id="answer3"
                    className="form-input"
                    placeholder="Answer"
                    value={answer3}
                    onChange={(event) => setAnswer3(event.target.value)}
                  />
                </div>
              </div>
            </div>
          </div>
          <div className="form-actions">
            <button id="signup-btn" className="btn primary" type="submit">
              Create account
            </button>
            <Link className="btn ghost" href="/sdk-data/login">
              Back to Login
            </Link>
          </div>
          {status !== "idle" ? (
            <div className="notice">
              <strong>{status === "success" ? "Success" : "Status"}</strong>
              <p>{message}</p>
            </div>
          ) : null}
        </form>
      </section>
    </div>
  );
}
