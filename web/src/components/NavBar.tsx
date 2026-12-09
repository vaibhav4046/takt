"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_LINKS = [
  { href: "/", label: "Overview" },
  { href: "/console", label: "Guardrail Lab" },
  { href: "/paper", label: "Whitepaper" },
  { href: "/codelab", label: "Codelab" },
];

export function NavBar() {
  const pathname = usePathname();

  return (
    <header className="w-full bg-black text-[#f5f5f7]">
      {/* Restrained 44px global strip */}
      <div className="mx-auto flex h-[44px] max-w-[1024px] items-center justify-between px-5 text-xs text-[#86868b]">
        <Link
          href="/"
          className="inline-flex items-center gap-2 font-medium text-[#f5f5f7] transition-colors hover:text-white"
        >
          <span className="h-2 w-2 rounded-full bg-[#00d959]" aria-hidden="true" />
          <span>Takt for QNX 8.0</span>
        </Link>
        <div className="flex items-center gap-5 font-mono text-[11px]">
          <span className="hidden sm:inline text-[#86868b]">x86_64 + aarch64le</span>
          <a
            href="https://github.com/vaibhav4046/takt"
            target="_blank"
            rel="noreferrer"
            className="text-[#2997ff] hover:underline"
          >
            GitHub
          </a>
        </div>
      </div>

      {/* Floating sticky Local glass bar */}
      <div className="sticky top-3 z-40 px-4 pb-2">
        <nav
          aria-label="Primary Takt navigation"
          className="local-glass mx-auto flex h-[52px] max-w-[1024px] items-center justify-between px-4 sm:px-5"
        >
          <Link
            href="/"
            className="flex items-baseline gap-2 whitespace-nowrap text-[#f5f5f7] hover:text-white"
          >
            <span className="text-[19px] font-semibold tracking-[-0.01em]">Takt</span>
            <span className="hidden font-mono text-xs text-[#86868b] sm:inline">/dev/takt0</span>
          </Link>

          <div className="flex items-center gap-3 sm:gap-6">
            <ul className="flex items-center gap-3 sm:gap-5">
              {NAV_LINKS.map((item) => {
                const active = pathname === item.href;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`text-xs sm:text-[13px] transition-colors ${
                        active
                          ? "font-medium text-white"
                          : "text-[#86868b] hover:text-[#f5f5f7]"
                      }`}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>

            <Link
              href="/console"
              className="inline-flex h-[32px] items-center justify-center whitespace-nowrap rounded-[980px] bg-[#0071e3] px-3.5 text-xs font-normal text-white transition-colors hover:bg-[#0076df] active:bg-[#006edb]"
            >
              Launch Lab
            </Link>
          </div>
        </nav>
      </div>
    </header>
  );
}
