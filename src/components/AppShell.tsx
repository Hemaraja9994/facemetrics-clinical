"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore } from "react";
import { BookOpen, ChevronRight, Crosshair, CircleUser, ClipboardCheck, FlaskConical, House, IdCard, Info, Menu, PanelLeftClose, PanelLeftOpen, Plus, Scale, ScanSearch, Shield, Sparkles, UserPlus, Users, Activity, Box, X } from "lucide-react";
import { api } from "@/lib/client/api";
import { initials } from "@/components/ui";
import { FaceMetricsMark } from "@/components/graphics";
import { TEAM_LINE } from "@/lib/team";
import InstallButton from "@/components/InstallButton";
import QuickSearch from "@/components/progress/QuickSearch";
import IdleGuard from "@/components/IdleGuard";
import { useAppSettings } from "@/lib/client/settings";
import { applyLocale } from "@/lib/dates";
import { clinicTitle } from "@/lib/settings";
import { DEVICE_DISCLAIMER } from "@/lib/legal";

interface Me { email: string; displayName: string | null; role: string }

export interface Crumb { label: string; href?: string }

type NavItem = { href: string; label: string; short: string; icon: typeof House; match: (path: string) => boolean };

const DASHBOARD: NavItem = { href: "/", label: "Dashboard", short: "Home", icon: House, match: (p) => p === "/" };
const SUBJECTS: NavItem = { href: "/subjects", label: "Subjects", short: "Subjects", icon: IdCard, match: (p) => (p.startsWith("/subjects") && p !== "/subjects/new") || p.startsWith("/sessions") || p.startsWith("/images") };
const REGISTER: NavItem = { href: "/subjects/new", label: "Register subject", short: "Register", icon: UserPlus, match: (p) => p === "/subjects/new" };
const REFERENCE: NavItem = { href: "/reference", label: "Reference & protocol", short: "Reference", icon: BookOpen, match: (p) => p.startsWith("/reference") };
const STUDY: NavItem = { href: "/study", label: "Study cockpit", short: "Study", icon: FlaskConical, match: (p) => p.startsWith("/study") };
const RELIABILITY: NavItem = { href: "/reliability", label: "Reliability studies", short: "Reliability", icon: ClipboardCheck, match: (p) => p.startsWith("/reliability") };
const CALCARD: NavItem = { href: "/calibration-card", label: "Calibration card", short: "Card", icon: Crosshair, match: (p) => p.startsWith("/calibration-card") };
const ABOUT: NavItem = { href: "/about", label: "About", short: "About", icon: Info, match: (p) => p.startsWith("/about") };
const TEAM: NavItem = { href: "/users", label: "Team", short: "Team", icon: Users, match: (p) => p.startsWith("/users") };
const ACCOUNT: NavItem = { href: "/account", label: "Account", short: "Account", icon: CircleUser, match: (p) => p.startsWith("/account") };
const SIM: NavItem = { href: "/simulator", label: "Surgery simulator", short: "Sim", icon: Sparkles, match: (p) => p.startsWith("/simulator") };
const STUDIO: NavItem = { href: "/studio-3d", label: "3D relighting studio", short: "3D", icon: Box, match: (p) => p.startsWith("/studio-3d") };
const SCANNER: NavItem = { href: "/scanner", label: "Surgical scanner", short: "Scan", icon: ScanSearch, match: (p) => p.startsWith("/scanner") };
const DYNAMIC: NavItem = { href: "/dynamic", label: "Dynamic actions", short: "Dynamic", icon: Activity, match: (p) => p.startsWith("/dynamic") };
const COMPLY: NavItem = { href: "/compliance", label: "Compliance", short: "Comply", icon: Shield, match: (p) => p.startsWith("/compliance") };
const LEGAL: NavItem = { href: "/privacy", label: "Privacy & terms", short: "Legal", icon: Scale, match: (p) => p.startsWith("/privacy") || p.startsWith("/terms") || p.startsWith("/disclaimer") };

/** Side menu groups (tablet rail and desktop sidebar). */
const GROUPS: { title: string; items: NavItem[] }[] = [
  { title: "Workspace", items: [DASHBOARD, SUBJECTS, REGISTER, SIM, STUDIO, SCANNER, DYNAMIC] },
  { title: "Research", items: [STUDY, RELIABILITY] },
  { title: "Knowledge", items: [REFERENCE, CALCARD, ABOUT, LEGAL] },
  { title: "Admin", items: [TEAM, COMPLY, ACCOUNT] },
];

/** Phone bottom tab bar. */
const TABS: NavItem[] = [DASHBOARD, SUBJECTS, STUDY, REFERENCE, ACCOUNT];

const ROLE_LABEL: Record<string, string> = { admin: "Administrator", surgeon: "Surgeon", staff: "Staff" };

/** Breadcrumb trail worked out from the address alone; pages that know more can replace it with useBreadcrumb. */
function crumbsFor(path: string): Crumb[] {
  const seg = path.split("/").filter(Boolean);
  if (!seg.length) return [{ label: "Dashboard" }];
  switch (seg[0]) {
    case "subjects":
      if (seg.length === 1) return [{ label: "Subjects" }];
      if (seg[1] === "new") return [{ label: "Subjects", href: "/subjects" }, { label: "Register subject" }];
      if (seg[2] === "compare") return [{ label: "Subjects", href: "/subjects" }, { label: seg[1], href: `/subjects/${seg[1]}` }, { label: "Compare" }];
      return [{ label: "Subjects", href: "/subjects" }, { label: seg[1] }];
    case "sessions":
      return seg[2] === "capture"
        ? [{ label: "Subjects", href: "/subjects" }, { label: "Session", href: `/sessions/${seg[1]}` }, { label: "Capture" }]
        : [{ label: "Subjects", href: "/subjects" }, { label: "Session" }];
    case "images": return [{ label: "Subjects", href: "/subjects" }, { label: "Photo analysis" }];
    case "reference": return [{ label: "Reference & protocol" }];
    case "calibration-card": return [{ label: "Calibration card" }];
    case "reliability": return seg.length === 1 ? [{ label: "Reliability" }] : [{ label: "Reliability", href: "/reliability" }, { label: "Study" }];
    case "study": return [{ label: "Study cockpit" }];
    case "about": return [{ label: "About" }];
    case "users": return [{ label: "Team" }];
    case "account": return [{ label: "Account" }];
    case "simulator": return [{ label: "Surgery simulator" }];
    case "studio-3d": return [{ label: "3D relighting studio" }];
    case "scanner": return [{ label: "Surgical scanner" }];
    case "dynamic": return [{ label: "Dynamic actions" }];
    case "compliance": return [{ label: "Compliance" }];
    case "privacy": return [{ label: "Privacy notice" }];
    case "terms": return [{ label: "Terms of use" }];
    case "disclaimer": return [{ label: "Disclaimer" }];
    default: return [{ label: "FaceMetrics" }];
  }
}

const CrumbContext = createContext<(c: Crumb[] | null) => void>(() => {});

/** Lets a page put a more exact trail in the title bar, e.g. Subjects › FM-001 › Session › Frontal. */
export function useBreadcrumb(crumbs: Crumb[] | null) {
  const set = useContext(CrumbContext);
  const key = crumbs ? JSON.stringify(crumbs) : "";
  useEffect(() => {
    if (!key) return;
    set(JSON.parse(key) as Crumb[]);
    return () => set(null);
  }, [key, set]);
}

const SIDEBAR_KEY = "fm.sidebar";

/* The folded/unfolded sidebar choice is remembered on this device. */
const sidebarListeners = new Set<() => void>();
let sidebarMemory = false; // used when localStorage is unavailable
function subscribeSidebar(cb: () => void) { sidebarListeners.add(cb); return () => { sidebarListeners.delete(cb); }; }
function readSidebar(): boolean {
  try { return localStorage.getItem(SIDEBAR_KEY) === "collapsed"; } catch { return sidebarMemory; }
}
function writeSidebar(next: boolean) {
  sidebarMemory = next;
  try { localStorage.setItem(SIDEBAR_KEY, next ? "collapsed" : "open"); } catch { /* storage unavailable */ }
  sidebarListeners.forEach((cb) => cb());
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [me, setMe] = useState<Me | null>(null);
  const [custom, setCustom] = useState<{ path: string; crumbs: Crumb[] } | null>(null);
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const menuOpen = menuPath === pathname;
  const collapsed = useSyncExternalStore(subscribeSidebar, readSidebar, () => false);
  const settings = useAppSettings();
  useEffect(() => { if (settings) applyLocale(settings.locale, settings.time_zone); }, [settings]);

  useEffect(() => {
    if (pathname.startsWith("/login")) return;
    let alive = true;
    api<Me>("/api/me").then((user) => { if (alive) setMe(user); }).catch(() => {});
    return () => { alive = false; };
  }, [pathname]);

  const toggleSidebar = () => writeSidebar(!collapsed);

  const setCrumbs = useCallback((c: Crumb[] | null) => setCustom(c ? { path: window.location.pathname, crumbs: c } : null), []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMenuPath(null); };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  if (pathname.startsWith("/login")) return <>{children}</>;

  const who = me?.displayName || me?.email || "FaceMetrics";
  const brand = settings ? clinicTitle(settings) : "FaceMetrics Clinical";
  const crumbs = custom && custom.path === pathname ? custom.crumbs : crumbsFor(pathname);
  const here = crumbs[crumbs.length - 1]?.label ?? "FaceMetrics";

  return (
    <CrumbContext.Provider value={setCrumbs}>
      <a href="#main" className="skip-link">Skip to main content</a>
      {/* Shown only when installed on Windows/desktop with the window-controls overlay: fills the window's own title strip. */}
      <div className="wco-strip" aria-hidden>
        <FaceMetricsMark size={20} />
        <span className="font-semibold">{brand}</span>
        <span className="opacity-60">· {here}</span>
      </div>

      <div className={`app-frame ${collapsed ? "is-collapsed" : ""}`}>
        <aside className="side-nav" aria-label="Main menu">
          <Link href="/" className="side-brand" title="FaceMetrics Clinical">
            <FaceMetricsMark size={40} />
            <span className="side-text min-w-0">
              <span className="block truncate text-[15px] font-bold leading-tight text-ink">{brand}</span>
              <span className="block truncate text-[11px] font-medium text-muted">Facial surgical measurement</span>
            </span>
          </Link>
          <nav className="side-groups">
            {GROUPS.map((group) => (
              <div key={group.title} className="side-group">
                <p className="side-group-title side-text">{group.title}</p>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link key={item.href} href={item.href} className="side-link" aria-current={item.match(pathname) ? "page" : undefined} title={item.label}>
                      <Icon className="size-[19px] shrink-0" aria-hidden />
                      <span className="side-text truncate">{item.label}</span>
                      <span className="side-short">{item.short}</span>
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>
          <button type="button" className="side-toggle" onClick={toggleSidebar} aria-label={collapsed ? "Expand menu" : "Fold menu away"} title={collapsed ? "Expand menu" : "Fold menu away"}>
            {collapsed ? <PanelLeftOpen className="size-[18px]" aria-hidden /> : <PanelLeftClose className="size-[18px]" aria-hidden />}
            <span className="side-text">Fold menu</span>
          </button>
        </aside>

        <div className="main-col">
          <header className="title-bar">
            <div className="title-bar-inner">
              <button type="button" className="menu-toggle" aria-label="Open menu" aria-expanded={menuOpen} aria-controls="mobile-menu" onClick={() => setMenuPath(pathname)}>
                <Menu className="size-5" aria-hidden />
              </button>
              <Link href="/" className="title-brand" aria-label="FaceMetrics Clinical, dashboard">
                <FaceMetricsMark size={34} />
              </Link>
              <nav aria-label="You are here" className="crumbs">
                <ol>
                  {crumbs.map((c, i) => {
                    const last = i === crumbs.length - 1;
                    return (
                      <li key={`${c.label}-${i}`} className={last ? "crumb-current" : "crumb-parent"}>
                        {i > 0 && <ChevronRight className="crumb-sep size-3.5" aria-hidden />}
                        {c.href && !last ? <Link href={c.href} className="crumb-link">{c.label}</Link> : <span aria-current={last ? "page" : undefined} className="truncate">{c.label}</span>}
                      </li>
                    );
                  })}
                </ol>
              </nav>
              <div className="ml-auto flex shrink-0 items-center gap-2">
                {settings?.photo_storage === "local" && <span className="hidden rounded-full bg-amber-100 px-2 py-1 text-[10px] font-semibold text-amber-900 sm:inline">Photos stay on this device</span>}
                <QuickSearch />
                <InstallButton />
                <Link href="/subjects/new" className="title-action" aria-label="Register a new subject" title="Register a new subject">
                  <Plus className="size-4" aria-hidden /><span className="hidden sm:inline">New subject</span>
                </Link>
                <Link href="/account" className="user-chip" title={me?.email ?? who}>
                  <span className="user-chip-text">
                    <span className="block truncate text-[13px] font-semibold leading-tight text-ink">{who}</span>
                    {me && <span className="role-badge">{ROLE_LABEL[me.role] ?? me.role}</span>}
                  </span>
                  <span className="avatar" aria-hidden>{initials(who)}</span>
                </Link>
              </div>
            </div>
          </header>

          <main id="main" tabIndex={-1} className="main-content">
            <p className="mb-3 rounded-2xl border border-line bg-[#f8f6fd] px-3 py-2 text-[11px] text-muted">{DEVICE_DISCLAIMER}</p>
            {children}
          </main>

          <footer className="app-footer text-center text-xs text-muted">
            <p className="font-semibold text-brand-deep">{TEAM_LINE}</p>
            <p className="mt-1">Quantitative documentation for clinician interpretation. Not a diagnostic device. Millimetre values are shown only for calibrated images.</p>
            <p className="mt-1"><Link className="link" href="/privacy">Privacy</Link> · <Link className="link" href="/terms">Terms</Link> · <Link className="link" href="/disclaimer">Disclaimer</Link></p>
          </footer>
        </div>
      </div>

      <nav className="bottom-nav" aria-label="Main menu">
        {TABS.map((item) => {
          const Icon = item.icon;
          return (
            <Link key={item.href} href={item.href} className="bottom-link" aria-current={item.match(pathname) ? "page" : undefined}>
              <Icon className="size-[19px]" aria-hidden />
              {item.short}
            </Link>
          );
        })}
      </nav>
      <div className={`mobile-drawer-root ${menuOpen ? "is-open" : ""}`} aria-hidden={!menuOpen}>
        <button type="button" className="mobile-drawer-backdrop" aria-label="Close menu" onClick={() => setMenuPath(null)} />
        <aside id="mobile-menu" className="mobile-drawer" aria-label="Main menu">
          <div className="mobile-drawer-head">
            <FaceMetricsMark size={36} />
            <span className="min-w-0">
              <span className="block truncate text-[15px] font-bold leading-tight text-ink">{brand}</span>
              <span className="block truncate text-[11px] font-medium text-muted">Facial surgical measurement</span>
            </span>
            <button type="button" className="mobile-drawer-close" aria-label="Close menu" onClick={() => setMenuPath(null)}>
              <X className="size-5" aria-hidden />
            </button>
          </div>
          <nav className="side-groups">
            {GROUPS.map((group) => (
              <div key={group.title} className="side-group">
                <p className="side-group-title">{group.title}</p>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link key={item.href} href={item.href} className="side-link" aria-current={item.match(pathname) ? "page" : undefined} onClick={() => setMenuPath(null)}>
                      <Icon className="size-[19px] shrink-0" aria-hidden />
                      <span className="side-text truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>
          <div className="mobile-drawer-actions">
            <Link href="/subjects/new" className="btn-primary w-full" onClick={() => setMenuPath(null)}>
              <Plus className="size-4" aria-hidden /> Register subject
            </Link>
            <InstallButton variant="link" />
          </div>
        </aside>
      </div>
      <IdleGuard />
    </CrumbContext.Provider>
  );
}
