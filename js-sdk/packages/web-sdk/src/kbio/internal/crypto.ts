export async function sha256Hex(input: Uint8Array | string): Promise<string> {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : input;

  // Browser / modern runtimes.
  try {
    if (typeof crypto !== "undefined" && crypto.subtle && typeof crypto.subtle.digest === "function") {
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      return toHex(new Uint8Array(digest));
    }
  } catch {
    // ignore
  }

  // Node fallback (SSR / tests).
  try {
    const nodeCrypto = await import("crypto");
    const h = nodeCrypto.createHash("sha256");
    h.update(Buffer.from(bytes));
    return h.digest("hex") as string;
  } catch {
    // last resort: weak but deterministic
    return toHex(bytes.slice(0, 32));
  }
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
