import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Libre_Caslon_Display } from "next/font/google";
import "./globals.css";
import { NavBar } from "@/components/NavBar";
import { TaktActionProvider } from "@/components/TaktActionContext";
import { GlobalVoiceBar } from "@/components/GlobalVoiceBar";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap" });
const serif = Libre_Caslon_Display({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-serif",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Takt — AI that answers to the kernel · QNX 8.0",
  description:
    "Takt runs INT8 AI models as a QNX 8.0 device (/dev/takt0): microsecond inference, kernel-enforced guardrails, crash recovery, and an MCP connector for agents.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrains.variable} ${serif.variable}`}>
      <body className="min-h-screen bg-black text-white antialiased selection:bg-[#CCFF00]/30">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-[#CCFF00] focus:px-4 focus:py-2 focus:text-xs focus:text-black"
        >
          Skip to content
        </a>
        <TaktActionProvider>
          <NavBar />
          <main id="main-content" className="mx-auto max-w-[1220px] px-4 pb-16 pt-6 sm:px-6">
            {children}
          </main>
          <GlobalVoiceBar />
        </TaktActionProvider>
      </body>
    </html>
  );
}
