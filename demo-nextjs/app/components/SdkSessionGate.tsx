"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

type GateProps = {
  children: ReactNode;
};

const PUBLIC_PATHS = new Set(["/sdk-data/login", "/sdk-data/signup"]);

export default function SdkSessionGate({ children }: GateProps) {
  const router = useRouter();
  const pathname = usePathname() || "";
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    if (!pathname.startsWith("/sdk-data")) {
      setAllowed(true);
      return;
    }
    if (PUBLIC_PATHS.has(pathname)) {
      setAllowed(true);
      return;
    }

    const userId = window.localStorage.getItem("kbio_user_id");
    const userUuid = window.localStorage.getItem("kbio_user_uuid");
    if (!userId && !userUuid) {
      setAllowed(false);
      router.replace("/sdk-data/login");
      return;
    }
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
