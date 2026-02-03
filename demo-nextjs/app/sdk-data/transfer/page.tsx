"use client";

import Link from "next/link";

export default function TransferPage() {
  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
  };

  return (
    <div className="page">
      <section className="hero">
        <div className="hero-grid">
          <div>
            <span className="badge">Transfer Scenario</span>
            <h1>Hybrid mode for high-risk actions.</h1>
            <p>
              Continuous authentication runs in the background while the transfer
              action fires an immediate single-event payload.
            </p>
            <div className="hero-actions">
              <Link className="btn ghost" href="/sdk-data/demo">
                Live Console
              </Link>
              <Link className="btn ghost" href="/sdk-data/continuous-auth">
                Transmission Modes
              </Link>
            </div>
          </div>
          <div className="signal-stack">
            <div className="signal-card">
              <strong>Mode</strong>
              <span>Hybrid: continuous + action</span>
            </div>
            <div className="signal-card">
              <strong>Action ID</strong>
              <span>transfer_submit</span>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <form className="form-card" id="transfer-form" onSubmit={handleSubmit}>
          <h2>Demo transfer form</h2>
          <div className="form-grid">
            <div className="form-field">
              <label className="field-label" htmlFor="recipient">
                Recipient
              </label>
              <input id="recipient" className="form-input" placeholder="Ava Johnson" />
            </div>
            <div className="form-field">
              <label className="field-label" htmlFor="amount">
                Amount
              </label>
              <input id="amount" className="form-input" placeholder="$500.00" />
            </div>
            <div className="form-field">
              <label className="field-label" htmlFor="note">
                Note
              </label>
              <input id="note" className="form-input" placeholder="Invoice 1045" />
            </div>
          </div>
          <div className="form-actions">
            <button id="transfer-btn" className="btn primary" type="submit">
              Submit transfer
            </button>
            <Link className="btn ghost" href="/sdk-data/dashboard">
              Back to Dashboard
            </Link>
          </div>
        </form>
      </section>
    </div>
  );
}
