import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { site } from "@/content/site";
import "./globals.css";

// Both under the SIL Open Font License; see app/fonts.
const sans = localFont({
  src: "./fonts/schibsted.woff2",
  weight: "400 900",
  variable: "--sans",
  fallback: ["Helvetica Neue", "Arial", "sans-serif"],
});
const mono = localFont({
  src: [
    { path: "./fonts/commit-400.woff2", weight: "400" },
    { path: "./fonts/commit-700.woff2", weight: "700" },
  ],
  variable: "--mono",
  fallback: ["Menlo", "Consolas", "monospace"],
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title: `${site.name}, ${site.role.toLowerCase()}`,
  description: site.description,
};
export const viewport: Viewport = { themeColor: "#1a35f0" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="bright" className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
