"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BookOpen, CircleUser, House, IdCard, ScanFace, Users } from "lucide-react";
import { api } from "@/lib/client/api";
import { initials } from "@/components/ui";

interface Me { email: string; displayName: string | null; role: string }

const NAV: { href: string; label: string; short: string; icon: typeof House; match: (path: string) => boolean }[] = [
  { href: "/", label: "Dashboard", short: "Home", icon: House, match: (path) => path === "/" },
  { href: "/subjects", label: "Subjects", short: "Subjects", icon: IdCard, match: (path) => path.startsWith("/subjects") || path.startsWith("/sessions") || path.startsWith("/images") },
  { href: "/reference", label: "Reference & protocol", short: "Reference", icon: BookOpen, match: (path) => path.startsWith("/reference") },
  { href: "/users", label: "Team", short: "Team", icon: Users, match: (path) => path.startsWith("/users") },
  { href: "/account", label: "Account", short: "Account", icon: CircleUser, match: (path) => path.startsWith("/account") },
];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [me, setMe] = useState<Me | null>(null);

  useEffect(() => {
    if (pathname.startsWith("/login")) return;
    let alive = true;
    api<Me>("/api/me").then((user) => { if (alive) setMe(user); }).catch(() => {});
    return () => { alive = false; };
  }, [pathname]);

  if (pathname.startsWith("/login")) return <>{children}</>;

  const who = me?.displayName || me?.email || "FaceMetrics";

  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-30 border-b border-white/70 bg-white/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <Link href="/" className="flex min-w-0 items-center gap-2.5">
            <span className="brand-mark" aria-hidden><ScanFace className="size-5" /></span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-bold leading-tight text-ink">FaceMetrics <span className="font-medium text-muted">Clinical</span></span>
              <span className="block truncate text-[10px] font-semibold text-brand">Yenepoya Medical College</span>
            </span>
          </Link>
          <nav className="ml-2 hidden items-center gap-1 lg:flex" aria-label="Primary">
            {NAV.map((item) => (
              <Link key={item.href} href={item.href} className="nav-pill" aria-current={item.match(pathname) ? "page" : undefined}>{item.label}</Link>
            ))}
            <Link href="/about" className="nav-pill" aria-current={pathname.startsWith("/about") ? "page" : undefined}>About</Link>
          </nav>
          <Link href="/account" className="avatar ml-auto" aria-label="Account" title={who}>{initials(who)}</Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5">{children}</main>
      <footer className="app-footer mx-auto w-full max-w-6xl px-4 pt-2 text-center text-xs text-muted">
        <p className="font-semibold text-brand-deep">Department of ENT, Yenepoya Medical College, Mangaluru</p>
        <p className="mt-1">Quantitative documentation for clinician interpretation. Not a diagnostic device. Millimetre values are shown only for calibrated images.</p>
      </footer>
      <nav className="bottom-nav" aria-label="Primary">
        {NAV.map((item) => {
          const Icon = item.icon;
          return (
            <Link key={item.href} href={item.href} className="bottom-link" aria-current={item.match(pathname) ? "page" : undefined}>
              <Icon className="size-[18px]" aria-hidden />
              {item.short}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
