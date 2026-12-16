"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/client/api";

interface Cmd { id: string; label: string; hint?: string; run: () => void }
interface SessionRow { id: string; subject_id: string; module: string; timepoint: string }
interface SubjectRow { id: string }

const NAV = [
  { href: "/", label: "Worklist" },
  { href: "/subjects", label: "Subjects" },
  { href: "/reference", label: "Protocol" },
  { href: "/users", label: "Team" },
  { href: "/about", label: "About" },
];

/** Top glass bar (wordmark, clinic, search → command palette), density toggle and Ctrl/Cmd-K palette. */
export default function AppShell({ children, clinic }: { children: React.ReactNode; clinic?: string }) {
  const path = usePathname();
  const bare = path.startsWith("/login") || path.includes("/print");
  const [open, setOpen] = useState(false);
  const [density, setDensity] = useState<"comfortable" | "compact">("comfortable");

  useEffect(() => {
    const saved = localStorage.getItem("fm-density");
    if (saved === "compact") { document.documentElement.dataset.density = "compact"; queueMicrotask(() => setDensity("compact")); }
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen((o) => !o); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function toggleDensity() {
    const next = density === "compact" ? "comfortable" : "compact";
    setDensity(next);
    document.documentElement.dataset.density = next;
    localStorage.setItem("fm-density", next);
  }

  if (bare) return <main className="mx-auto w-full max-w-7xl px-4 py-6">{children}</main>;
  return (
    <>
      <header className="no-print sticky top-0 z-30 px-3 pt-3">
        <nav className="glass mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2" aria-label="Main">
          <Link href="/" className="mr-2 flex items-baseline gap-2">
            <span className="text-lg font-bold tracking-tight text-[var(--paper)]">FaceMetrics</span>
            <span className="text-lg font-normal text-[var(--teal-bright)]">Clinical</span>
          </Link>
          {clinic && <span className="hidden text-sm text-[var(--text-muted)] md:inline">{clinic}</span>}
          <div className="order-3 -mx-1 flex w-full gap-1 overflow-x-auto md:order-none md:w-auto">
            {NAV.map((n) => {
              const active = n.href === "/" ? path === "/" : path.startsWith(n.href);
              return <Link key={n.href} href={n.href} className={`shrink-0 rounded-xl px-3 py-2 text-sm font-semibold ${active ? "bg-[var(--glass-strong)] text-[var(--paper)]" : "text-[var(--text-muted)] hover:text-[var(--paper)]"}`}>{n.label}</Link>;
            })}
          </div>
          <div className="ml-auto flex items-center gap-2">
            <button onClick={() => setOpen(true)} className="input flex w-auto items-center justify-between gap-3 text-left text-[var(--text-faint)] sm:w-60" aria-label="Search and commands (Ctrl+K)">
              <span>Search<span className="hidden sm:inline"> or jump…</span></span><kbd className="chip hidden !min-h-0 px-2 py-0 text-[11px] sm:inline-flex">Ctrl K</kbd>
            </button>
            <button onClick={toggleDensity} className="btn-secondary hidden px-3 text-xs sm:inline-flex" aria-pressed={density === "compact"} title="Density">{density === "compact" ? "Compact" : "Comfortable"}</button>
            <Link href="/account" className="btn-secondary px-3 text-xs">Account</Link>
          </div>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">{children}</main>
      <footer className="no-print px-4 pb-5 text-center text-xs text-[var(--text-faint)]">
        Quantitative documentation for clinician interpretation. Not a diagnostic device. Millimetre values are shown only for calibrated images.
      </footer>
      {open && <CommandPalette onClose={() => setOpen(false)} />}
    </>
  );
}

function CommandPalette({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [subjects, setSubjects] = useState<SubjectRow[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    let alive = true;
    api<SessionRow[]>("/api/sessions").then((s) => alive && setSessions(s)).catch(() => {});
    api<SubjectRow[]>("/api/subjects").then((s) => alive && setSubjects(s)).catch(() => {});
    return () => { alive = false; };
  }, []);

  const go = useCallback((href: string) => { onClose(); router.push(href); }, [onClose, router]);
  const cmds: Cmd[] = useMemo(() => {
    const last = sessions[0];
    const list: Cmd[] = [
      { id: "new", label: "New session", hint: "choose subject and module", run: () => go("/sessions/new") },
      ...(last ? [
        { id: "frontal", label: "New frontal photo", hint: `session ${last.id}`, run: () => go(`/sessions/${last.id}/capture/frontal`) },
        { id: "compare", label: "Open last comparison", hint: `subject ${last.subject_id}`, run: () => go(`/subjects/${last.subject_id}/compare`) },
        { id: "export", label: "Export last session", hint: `session ${last.id}`, run: () => go(`/sessions/${last.id}?export=1`) },
      ] : []),
      { id: "subject-new", label: "Register subject", run: () => go("/subjects/new") },
      { id: "protocol", label: "Reference & protocol", run: () => go("/reference") },
      ...subjects.map((s) => ({ id: `s-${s.id}`, label: `Patient ${s.id}`, hint: "open subject", run: () => go(`/subjects/${s.id}`) })),
      ...sessions.map((s) => ({ id: `x-${s.id}`, label: `Session ${s.id}`, hint: `${s.subject_id} · ${s.timepoint}`, run: () => go(`/sessions/${s.id}`) })),
    ];
    const t = q.trim().toLowerCase();
    return (t ? list.filter((c) => `${c.label} ${c.hint ?? ""}`.toLowerCase().includes(t)) : list).slice(0, 12);
  }, [q, sessions, subjects, go]);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 px-3 pt-[12vh]" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Command palette" className="glass-strong sheet-in w-full max-w-xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <input ref={inputRef} value={q} onChange={(e) => { setQ(e.target.value); setI(0); }} placeholder="Jump to patient, new frontal photo, compare, export…"
          className="w-full border-b border-[var(--stroke)] bg-transparent px-4 py-4 text-base text-[var(--paper)] outline-none placeholder:text-[var(--text-faint)]"
          onKeyDown={(e) => {
            if (e.key === "Escape") onClose();
            else if (e.key === "ArrowDown") { e.preventDefault(); setI((x) => Math.min(cmds.length - 1, x + 1)); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setI((x) => Math.max(0, x - 1)); }
            else if (e.key === "Enter") cmds[i]?.run();
          }} />
        <ul className="max-h-[50vh] overflow-y-auto p-2" role="listbox">
          {cmds.map((c, k) => (
            <li key={c.id} role="option" aria-selected={k === i}>
              <button onMouseEnter={() => setI(k)} onClick={c.run} className={`flex min-h-[44px] w-full items-center justify-between rounded-xl px-3 text-left text-sm ${k === i ? "bg-[var(--glass-strong)] text-[var(--paper)]" : "text-[var(--text-muted)]"}`}>
                <span className="font-semibold">{c.label}</span>{c.hint && <span className="num text-xs text-[var(--text-faint)]">{c.hint}</span>}
              </button>
            </li>
          ))}
          {!cmds.length && <li className="px-3 py-3 text-sm text-[var(--text-faint)]">No matches.</li>}
        </ul>
      </div>
    </div>
  );
}
