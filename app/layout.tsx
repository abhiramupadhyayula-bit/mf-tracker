import "./globals.css";
import type { ReactNode } from "react";

export const metadata = { title: "Meera's Fund Report", description: "Weekly mutual fund performance in plain language" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="top"><a href="/">☕ Meera&apos;s Saturday Fund Report</a><span>Powered by public AMFI data · Gemini Flash</span></header>
        <main>{children}</main>
      </body>
    </html>
  );
}
