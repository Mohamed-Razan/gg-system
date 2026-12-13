"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Home", match: [] as string[], icon: "M3 11l9-8 9 8v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1v-9z" },
  // Chocolate investments live under /investments/*
  { href: "/chocolates", label: "Chocolates", match: ["/chocolates", "/investments"], icon: "M5 3h14a1 1 0 011 1v16a1 1 0 01-1 1H5a1 1 0 01-1-1V4a1 1 0 011-1zM4 9h16M4 15h16M10 3v18M15 3v18" },
  { href: "/textiles", label: "Textiles", match: ["/textiles"], icon: "M8 3l-5 3 2 4 3-1v12h8V9l3 1 2-4-5-3a4 4 0 01-8 0z" },
];

function active(path: string, l: (typeof LINKS)[number]) {
  return l.href === "/" ? path === "/" : l.match.some((m) => path.startsWith(m));
}

export function DesktopNav() {
  const path = usePathname();
  return (
    <>
      {LINKS.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
            active(path, l) ? "bg-white/15 text-white" : "text-choc-100 hover:bg-white/10"
          }`}
        >
          {l.label}
        </Link>
      ))}
    </>
  );
}

export function BottomNav({ signOut }: { signOut: React.ReactNode }) {
  const path = usePathname();
  return (
    <nav className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-choc-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
      <div className="mx-auto grid max-w-md grid-cols-4">
        {LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${
              active(path, l) ? "text-choc-700" : "text-choc-400"
            }`}
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d={l.icon} />
            </svg>
            {l.label}
          </Link>
        ))}
        {signOut}
      </div>
    </nav>
  );
}
