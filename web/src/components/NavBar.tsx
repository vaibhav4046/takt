"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/", label: "Telemetry Propagator" },
  { href: "/console", label: "Operator Console & Guardrail Lab" },
  { href: "/paper", label: "Technical Whitepaper" },
  { href: "/codelab", label: "QNX 8.0 Codelab" },
];

export function NavBar() {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-40 border-b border-[#222833] bg-[#090B0E]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded border border-[#06B6D4]/50 bg-[#11151B] font-mono text-xs font-bold text-[#06B6D4]">
            T0
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-semibold tracking-wider text-[#E8EDF5]">
                TAKT
              </span>
              <span className="rounded border border-[#222833] bg-[#11151B] px-1.5 py-0.5 font-mono text-[11px] text-[#06B6D4]">
                /dev/takt0
              </span>
            </div>
            <p className="text-[11px] text-[#8B95A7]">
              QNX OS 8.0 Deterministic AI &amp; Runtime Action Guardrails
            </p>
          </div>
        </Link>

        <nav className="flex flex-wrap items-center gap-1" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`takt-transition rounded px-3 py-1.5 font-mono text-xs ${
                  active
                    ? "border border-[#06B6D4]/60 bg-[#161B23] text-[#E8EDF5]"
                    : "border border-transparent text-[#8B95A7] hover:border-[#222833] hover:text-[#E8EDF5]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
