"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

type GateProps = {
  children: ReactNode;
};

const PUBLIC_PATHS = new Set([
  "/sdk-data/login",
  "/sdk-data/signup",
  "/sdk-data/features",
  "/sdk-data/session-identity",
  "/sdk-data/continuous-auth"
]);

export default function SdkSessionGate({ children }: GateProps) {
  const router = useRouter();
  const pathname = usePathname() || "";
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    if (!pathname.startsWith("/sdk-data")) {
      setAllowed(true);
      return;
    }
    // SDK data pages are now public; no login gate.
    setAllowed(true);
  }, [pathname, router]);

  if (!allowed) {
    return (
      <div className="page">
        <section className="section">
          <div className="card">
            <h3>Checking session</h3>
            <p>Redirecting to login…</p>
          </div>
        </section>
      </div>
    );
  }

  return <>{children}</>;
}
