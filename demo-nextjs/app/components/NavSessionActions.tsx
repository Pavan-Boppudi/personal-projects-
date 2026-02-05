"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type SessionState = {
  userId: string | null;
  userUuid: string | null;
  username: string | null;
};

const readSession = (): SessionState => {
  if (typeof window === "undefined") {
    return { userId: null, userUuid: null, username: null };
  }
  return {
    userId: window.localStorage.getItem("kbio_user_id"),
    userUuid: window.localStorage.getItem("kbio_user_uuid"),
    username: window.localStorage.getItem("kbio_username")
  };
};

export default function NavSessionActions() {
  const [session, setSession] = useState<SessionState>({
    userId: null,
    userUuid: null,
    username: null
  });

  useEffect(() => {
    const handleStorage = () => setSession(readSession());
    handleStorage();
    window.addEventListener("storage", handleStorage);
    const interval = window.setInterval(handleStorage, 2000);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.clearInterval(interval);
    };
  }, []);

  const handleLogout = () => {
    window.localStorage.removeItem("kbio_user_id");
    window.localStorage.removeItem("kbio_user_uuid");
    window.localStorage.removeItem("kbio_username");
    window.sessionStorage.removeItem("kbio_session_id");
    window.sessionStorage.removeItem("kbio_pulse_id");
    window.location.href = "/sdk-data/login";
  };

  const displayName =
    session.username ||
    (session.userId ? `User ${session.userId}` : session.userUuid ? `User ${session.userUuid.slice(0, 8)}` : null);
  const isLoggedIn = Boolean(session.userId || session.userUuid);
  const launchHref = isLoggedIn ? "/sdk-data/dashboard" : "/sdk-data/login";

  return (
    <div className="nav-actions">
      {isLoggedIn ? (
        <Link className="btn ghost" href="/sdk-data/demo">
          Live Console
        </Link>
      ) : null}
      <Link className="btn primary" href={launchHref}>
        Launch Demo
      </Link>
      {isLoggedIn ? (
        <div className="nav-session">
          <Link className="nav-session-pill" href="/sdk-data/dashboard">
            <span className="nav-session-dot" />
            {displayName}
          </Link>
          <button className="btn ghost" type="button" onClick={handleLogout}>
            Logout
          </button>
        </div>
      ) : (
        <div className="nav-session">
          <Link className="btn ghost" href="/sdk-data/login">
            Login
          </Link>
          <Link className="btn ghost" href="/sdk-data/signup">
            Sign up
          </Link>
        </div>
      )}
    </div>
  );
}
