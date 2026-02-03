"use client";

import { useEffect, useState } from "react";

export default function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timeout = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(timeout);
  }, [copied]);

  return (
    <button
      className="copy-button"
      type="button"
      data-copied={copied ? "true" : "false"}
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
      }}
    >
      <span className="copy-icon">[]</span>
      {copied ? "Copied" : "Copy"}
    </button>
  );
}
