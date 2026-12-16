"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, ClipboardCheck, Crosshair, CornerDownLeft, FlaskConical, House, IdCard, Info, Layers, Search, UserPlus, Users, X } from "lucide-react";
import { api } from "@/lib/client/api";
import { MODULE_BY_ID } from "@/lib/modules/registry";
import { timepointLabel } from "@/lib/progress/journey";
import type { ModuleId } from "@/lib/types";

interface SubjectRow { id: string; age_years: number | null; sex: string; session_count: number; modules: string | null }
interface SessionRow { id: string; subject_id: string; module: ModuleId; timepoint: string }
interface Item { key: string; kind: "Page" | "Subject" | "Session"; title: string; sub: string; href: string; icon: typeof House; words: string }

const PAGES: Omit<Item, "words">[] = [
  { key: "p-home", kind: "Page", title: "Dashboard", sub: "Home", href: "/", icon: House },
  { key: "p-subjects", kind: "Page", title: "Subjects", sub: "All registered subjects", href: "/subjects", icon: IdCard },
  { key: "p-new", kind: "Page", title: "Register subject", sub: "New subject, history and consent", href: "/subjects/new", icon: UserPlus },
  { key: "p-study", kind: "Page", title: "Study cockpit", sub: "Enrolment, follow-up completion, reliability", href: "/study", icon: FlaskConical },
  { key: "p-rel", kind: "Page", title: "Reliability studies", sub: "ICC, Bland–Altman", href: "/reliability", icon: ClipboardCheck },
  { key: "p-ref", kind: "Page", title: "Reference & protocol", sub: "Landmarks, measures, photo standards", href: "/reference", icon: BookOpen },
  { key: "p-series", kind: "Page", title: "Views by procedure", sub: "Henderson 2005 photo series", href: "/reference#series", icon: BookOpen },
  { key: "p-card", kind: "Page", title: "Calibration card", sub: "Print the scale card", href: "/calibration-card", icon: Crosshair },
  { key: "p-team", kind: "Page", title: "Team", sub: "Users and roles", href: "/users", icon: Users },
  { key: "p-about", kind: "Page", title: "About", sub: "Team and method", href: "/about", icon: Info },
];

/** Search box in the title bar (Ctrl+K or / opens it): subject IDs, session IDs and pages. No patient names are stored, so none are searched. */
export default function QuickSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const [data, setData] = useState<{ subjects: SubjectRow[]; sessions: SessionRow[] } | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const show = useCallback(() => { setOpen(true); setQ(""); setSel(0); }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);
      if ((e.key === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !typing)) { e.preventDefault(); show(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [show]);

  useEffect(() => {
    if (!open) return;
    setTimeout(() => input.current?.focus(), 0);
    Promise.all([api<SubjectRow[]>("/api/subjects").catch(() => []), api<SessionRow[]>("/api/sessions").catch(() => [])])
      .then(([subjects, sessions]) => setData({ subjects, sessions }));
  }, [open]);

  const items = useMemo<Item[]>(() => {
    const all: Item[] = [
      ...PAGES.map((p) => ({ ...p, words: `${p.title} ${p.sub}`.toLowerCase() })),
      ...(data?.subjects ?? []).map((s) => ({
        key: `s-${s.id}`, kind: "Subject" as const, title: s.id, href: `/subjects/${s.id}`, icon: IdCard,
        sub: [s.age_years != null ? `${s.age_years} y` : null, s.sex !== "unspecified" ? s.sex : null, `${s.session_count} session${s.session_count === 1 ? "" : "s"}`,
          s.modules ? s.modules.split(",").map((m) => MODULE_BY_ID[m as ModuleId]?.name ?? m).join(", ") : null].filter(Boolean).join(" · "),
        words: `${s.id} ${s.modules ?? ""}`.toLowerCase(),
      })),
      ...(data?.sessions ?? []).map((s) => ({
        key: `x-${s.id}`, kind: "Session" as const, title: s.id, href: `/sessions/${s.id}`, icon: Layers,
        sub: `${s.subject_id} · ${MODULE_BY_ID[s.module]?.name ?? s.module} · ${timepointLabel(s.timepoint)}`,
        words: `${s.id} ${s.subject_id} ${MODULE_BY_ID[s.module]?.name ?? s.module} ${s.timepoint} ${timepointLabel(s.timepoint)}`.toLowerCase(),
      })),
    ];
    const terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return [...all.filter((i) => i.kind === "Page").slice(0, 5), ...all.filter((i) => i.kind === "Subject").slice(0, 5)];
    return all.filter((i) => terms.every((t) => i.words.includes(t) || i.title.toLowerCase().includes(t))).slice(0, 20);
  }, [data, q]);

  const go = (i: Item | undefined) => { if (!i) return; setOpen(false); router.push(i.href); };

  return (
    <>
      <button type="button" className="search-trigger" onClick={show} aria-label="Search subjects, sessions and pages" title="Search (Ctrl+K)">
        <Search className="size-4" aria-hidden />
        <span className="search-trigger-text">Search IDs and pages</span>
        <kbd className="search-kbd">Ctrl K</kbd>
      </button>
      {open && (
        <div className="qs-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="qs-panel" role="dialog" aria-modal="true" aria-label="Quick search">
            <div className="qs-input-row">
              <Search className="size-5 shrink-0 text-brand" aria-hidden />
              <input ref={input} className="qs-input" value={q} placeholder="Subject ID, session ID, procedure or page…" aria-label="Search"
                role="combobox" aria-expanded="true" aria-controls="qs-list" aria-activedescendant={items[sel] ? `qs-${items[sel].key}` : undefined}
                onChange={(e) => { setQ(e.target.value); setSel(0); }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") { e.preventDefault(); setSel((n) => Math.min(items.length - 1, n + 1)); }
                  else if (e.key === "ArrowUp") { e.preventDefault(); setSel((n) => Math.max(0, n - 1)); }
                  else if (e.key === "Enter") { e.preventDefault(); go(items[sel]); }
                  else if (e.key === "Escape") setOpen(false);
                }} />
              <button type="button" className="qs-close" onClick={() => setOpen(false)} aria-label="Close search"><X className="size-4" aria-hidden /></button>
            </div>
            <ul id="qs-list" role="listbox" className="qs-list">
              {items.length === 0 && <li className="qs-empty">{data ? "Nothing matches. Patient names are not stored, so search by ID or procedure." : "Loading…"}</li>}
              {items.map((it, i) => {
                const Icon = it.icon;
                return (
                  <li key={it.key} id={`qs-${it.key}`} role="option" aria-selected={i === sel} className="qs-item"
                    onMouseEnter={() => setSel(i)} onMouseDown={(e) => { e.preventDefault(); go(it); }}>
                    <span className="qs-icon"><Icon className="size-4" aria-hidden /></span>
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate font-semibold text-ink ${it.kind !== "Page" ? "font-mono" : ""}`}>{it.title}</span>
                      <span className="block truncate text-xs text-muted">{it.sub}</span>
                    </span>
                    <span className="qs-kind">{it.kind}</span>
                    {i === sel && <CornerDownLeft className="size-4 shrink-0 text-muted" aria-hidden />}
                  </li>
                );
              })}
            </ul>
            <p className="qs-foot">↑ ↓ to move · Enter to open · Esc to close</p>
          </div>
        </div>
      )}
    </>
  );
}
