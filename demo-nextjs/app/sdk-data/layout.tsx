import type { ReactNode } from "react";
import SdkSessionGate from "../components/SdkSessionGate";

export default function SdkDataLayout({ children }: { children: ReactNode }) {
  return <SdkSessionGate>{children}</SdkSessionGate>;
}
