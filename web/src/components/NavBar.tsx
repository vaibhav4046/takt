"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTaktActions } from "@/components/TaktActionContext";

const NAV_LINKS = [
  { href: "/", label: "Overview" },
  { href: "/console", label: "Console" },
  { href: "/paper", label: "Paper" },
  { href: "/codelab", label: "Codelab" },
];

export function NavBar() {
  const pathname = usePathname();
  const { telemetry, amcMode } = useTaktActions();

  return (
    <header className="sticky top-0 z-40 border-b border-[#222833] bg-[#090B0E]/90 backdrop-blur-md">
      <nav
        aria-label="Primary Takt navigation"
        className="mx-auto flex h-12 max-w-[1220px] items-center justify-between gap-2 px-3 sm:px-6"
      >
        <Link href="/" className="flex shrink-0 items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${
              telemetry.connected ? "bg-[#10B981]" : "bg-[#06B6D4]"
            }`}
            aria-hidden="true"
          />
          <span className="font-mono text-sm font-bold tracking-tight text-[#E8EDF5]">Takt</span>
          <span className="hidden font-mono text-xs text-[#64748B] sm:inline">/dev/takt0</span>
        </Link>

        <div className="flex items-center gap-3 sm:gap-6">
          <ul className="flex items-center gap-3 sm:gap-6">
            {NAV_LINKS.map((item) => {
              const active = pathname === item.href;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`font-mono text-xs sm:text-[13px] transition-colors ${
                      active ? "font-semibold text-[#06B6D4]" : "text-[#94A3B8] hover:text-[#E8EDF5]"
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>

          <span className="hidden rounded border border-[#222833] bg-[#11151B] px-2 py-0.5 font-mono text-[10px] text-[#94A3B8] sm:inline">
            {amcMode}
          </span>
        </div>
      </nav>
    </header>
  );
}
