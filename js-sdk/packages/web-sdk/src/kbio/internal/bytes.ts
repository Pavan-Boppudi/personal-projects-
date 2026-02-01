export function utf8ByteLength(text: string): number {
  if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(text).byteLength;
  // Fallback: approximate (worst-case 4 bytes/char)
  return text.length * 4;
}

