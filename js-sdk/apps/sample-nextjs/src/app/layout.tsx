import type { ReactNode } from "react";

export const metadata = {
  title: "kbio SDK Sample",
  description: "Real-time SDK playground"
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "ui-sans-serif, system-ui", margin: 0, padding: 24 }}>{children}</body>
    </html>
  );
}

