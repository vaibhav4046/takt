"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_LINKS = [
  { href: "/", label: "Overview" },
  { href: "/console", label: "Console" },
  { href: "/paper", label: "Paper" },
  { href: "/codelab", label: "Guide" },
];

export function NavBar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-3 z-40 w-full px-4 pt-3">
      <nav
        aria-label="Primary Takt navigation"
        className="mx-auto flex h-[48px] max-w-[980px] items-center justify-between rounded-[16px] bg-[rgba(18,18,18,0.78)] px-4 backdrop-blur-[20px] [box-shadow:0_0_0_1px_rgb(40,40,42)] sm:px-5"
      >
        <Link
          href="/"
          className="text-[17px] font-semibold tracking-[-0.015em] text-[#f5f5f7] transition-colors hover:text-white"
        >
          Takt
        </Link>

        <ul className="flex items-center gap-4 sm:gap-7">
          {NAV_LINKS.map((item) => {
            const active = pathname === item.href;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`text-xs sm:text-[13px] transition-colors ${
                    active ? "font-medium text-white" : "text-[#86868b] hover:text-[#f5f5f7]"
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
          className="inline-flex h-[30px] items-center justify-center whitespace-nowrap rounded-[980px] bg-[#0071e3] px-3.5 text-xs font-normal text-white transition-colors hover:bg-[#0076df] active:bg-[#006edb]"
        >
          Open Console
        </Link>
      </nav>
    </header>
  );
}
