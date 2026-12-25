import type { Metadata, Viewport } from "next";
import { Anybody, Instrument_Sans } from "next/font/google";
import { siteUrl } from "@/lib/config";
import "./globals.css";

const display = Anybody({ subsets: ["latin"], axes: ["wdth"], variable: "--f-display" });
const body = Instrument_Sans({ subsets: ["latin"], axes: ["wdth"], variable: "--f-body" });

export const metadata: Metadata = { metadataBase: new URL(siteUrl()) };
export const viewport: Viewport = { themeColor: "#010302", colorScheme: "dark" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
