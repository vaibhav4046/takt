import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { NavBar } from "@/components/NavBar";
import { TaktActionProvider } from "@/components/TaktActionContext";
import { GlobalVoiceBar } from "@/components/GlobalVoiceBar";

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
  title: "Takt (/dev/takt0) — Deterministic AI Inference & Action Guardrail Resource Manager for QNX 8.0",
  description:
    "Microsecond-bounded INT8 inference, capability-scoped shm_create_handle() IPC, OS-enforced guardrails, takt-mcp, and AssemblyAI v3 operator control for QNX OS 8.0.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrains.variable}`}>
      <body className="min-h-screen bg-[#090B0E] text-[#E8EDF5] antialiased selection:bg-[#06B6D4]/25">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-[#06B6D4] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-[#090B0E]"
        >
          Skip to main content
        </a>
        <TaktActionProvider>
          <NavBar />
          <main id="main-content" className="mx-auto max-w-[1220px] px-4 pb-36 pt-6 sm:px-6">
            {children}
          </main>
          <GlobalVoiceBar />
        </TaktActionProvider>
      </body>
    </html>
  );
}
