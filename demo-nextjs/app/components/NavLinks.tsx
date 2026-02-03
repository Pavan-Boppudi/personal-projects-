"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type SessionState = {
  userId: string | null;
  userUuid: string | null;
};

const readSession = (): SessionState => {
  if (typeof window === "undefined") {
    return { userId: null, userUuid: null };
  }
  return {
    userId: window.localStorage.getItem("kbio_user_id"),
    userUuid: window.localStorage.getItem("kbio_user_uuid")
  };
};

export default function NavLinks() {
  const [session, setSession] = useState<SessionState>(() => readSession());
  const isLoggedIn = Boolean(session.userId || session.userUuid);

  useEffect(() => {
    const handleStorage = () => setSession(readSession());
    window.addEventListener("storage", handleStorage);
    const interval = window.setInterval(handleStorage, 2000);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.clearInterval(interval);
    };
  }, []);

  return (
    <nav className="nav">
      <Link href="/" className="nav-link">
        Overview
      </Link>
      <Link href="/bot-detection" className="nav-link">
        Bot Detection
      </Link>
      <Link href="/deep-ai" className="nav-link">
        Deep AI
      </Link>
      {isLoggedIn ? (
        <Link href="/sdk-data" className="nav-link">
          SDK Data
        </Link>
      ) : null}
    </nav>
  );
}
