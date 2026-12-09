import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { NavBar } from "@/components/NavBar";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  title: "TAKT (/dev/takt0) — QNX OS 8.0 Deterministic AI & Guardrail Telemetry",
  description:
    "Microkernel-native deterministic INT8 AI inference and OS-enforced runtime action-guardrail resource manager for BlackBerry QNX OS 8.0.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrains.variable}`}>
      <body className="min-h-screen bg-[#090B0E] text-[#E8EDF5] antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:border focus:border-[#06B6D4] focus:bg-[#11151B] focus:px-3 focus:py-2 focus:font-mono focus:text-xs focus:text-[#E8EDF5]"
        >
          Skip to main content
        </a>
        <NavBar />
        <main id="main-content" className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">{children}</main>
      </body>
    </html>
  );
}
