import { createKbio } from "./kbio/createKbio";
import type { Kbio } from "./kbio/types";

const kbio: Kbio = createKbio();

if (typeof window !== "undefined") {
  const w = window as any;
  if (!w.kbio || typeof w.kbio !== "object") w.kbio = {};
  w.kbio.fingerprint = kbio;
}

export default kbio;
export type { Kbio };
