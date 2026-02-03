export async function sha256Hex(input: string): Promise<string> {
  if (!input) return "";
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  if (!crypto?.subtle?.digest) {
    return "";
  }
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}
