"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTaktActions } from "@/components/TaktActionContext";

const NAV_LINKS = [
  { href: "/#demo", label: "Demo" },
  { href: "/#proof", label: "Proof" },
  { href: "/codelab", label: "Codelab" },
  { href: "/paper", label: "Paper" },
];

export function NavBar() {
  const pathname = usePathname();
  const { telemetry } = useTaktActions();

  return (
    <header className="sticky top-0 z-40">
      <nav
        aria-label="Primary"
        className="flex h-16 items-center justify-between gap-3 border-b border-[#262626] bg-black px-4 sm:px-9"
      >
        <Link href="/" className="flex shrink-0 items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${telemetry.connected ? "bg-[#CCFF00]" : "bg-white/40"}`}
            aria-hidden="true"
          />
          <span className="text-lg tracking-tight text-white">Takt</span>
          <span className="hidden font-mono text-xs text-white/40 md:inline">/dev/takt0</span>
        </Link>

        <ul className="hidden items-center gap-8 md:flex">
          {NAV_LINKS.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={pathname === item.href ? "page" : undefined}
                className="text-[15px] text-white/80 transition-colors hover:text-[#CCFF00]"
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-2 sm:gap-3">
          <a
            href="https://github.com/vaibhav4046/takt"
            target="_blank"
            rel="noreferrer"
            className="cta cta-ghost hidden sm:inline-flex"
            style={{ height: 36, padding: "0 20px", fontSize: 14 }}
          >
            GitHub
          </a>
          <Link
            href="/console"
            aria-current={pathname === "/console" ? "page" : undefined}
            className="cta"
            style={{ height: 36, padding: "0 20px", fontSize: 14 }}
          >
            Open console
          </Link>
        </div>
      </nav>

      <div className="flex items-center justify-around border-b border-[#262626] bg-black px-4 py-2 md:hidden">
        {NAV_LINKS.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`text-xs transition-colors ${
                active ? "font-semibold text-[#CCFF00]" : "text-white/75 hover:text-[#CCFF00]"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </div>

      {pathname === "/" && (
        <Link
          href="/#proof"
          className="flex h-[38px] items-center justify-center gap-2 bg-[#CCFF00] px-4 text-center text-[13px] text-[#110e08] sm:text-sm"
        >
          Running on QNX 8.0 · 7 of 7 live proofs captured
          <span aria-hidden="true">→</span>
        </Link>
      )}
    </header>
  );
}
