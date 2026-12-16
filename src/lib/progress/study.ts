import { timepointRank } from "./journey";

/** Follow-up ladder of the study, with the planned day after surgery for each visit. */
export const STUDY_LADDER: { tp: string; day: number }[] = [
  { tp: "pre", day: 0 }, { tp: "pod7", day: 7 }, { tp: "m1", day: 30 }, { tp: "m3", day: 91 }, { tp: "m6", day: 182 }, { tp: "m12", day: 365 },
];

export interface StudySessionRow { subject_id: string; session_id: string; timepoint: string; days_from_surgery: number | null; created_at: string; images: number; signed: number }
export type CellState = "none" | "started" | "captured" | "signed";
export interface MatrixRow { subject_id: string; cells: Record<string, { state: CellState; session_id: string | null }>; surgery: string | null; next: { tp: string; due: string } | null }

const addDays = (iso: string, d: number) => new Date(Date.parse(iso.slice(0, 10) + "T00:00:00Z") + d * 864e5).toISOString().slice(0, 10);

/**
 * Builds the follow-up matrix: one row per subject, one cell per ladder visit (best state of that visit's
 * sessions), the surgery date estimated from any session that records days from surgery, and the next
 * ladder visit with its due date. A row without a known surgery date gets no due date.
 */
export function buildMatrix(rows: StudySessionRow[]): MatrixRow[] {
  const bySubject = new Map<string, StudySessionRow[]>();
  for (const r of rows) bySubject.set(r.subject_id, [...(bySubject.get(r.subject_id) ?? []), r]);
  const rank: Record<CellState, number> = { none: 0, started: 1, captured: 2, signed: 3 };
  const out: MatrixRow[] = [];
  for (const [subject_id, list] of bySubject) {
    const cells: MatrixRow["cells"] = {};
    for (const { tp } of STUDY_LADDER) cells[tp] = { state: "none", session_id: null };
    let surgery: string | null = null;
    for (const s of list) {
      if (s.days_from_surgery !== null && s.timepoint !== "pre" && !surgery) surgery = addDays(s.created_at, -s.days_from_surgery);
      const c = cells[s.timepoint];
      if (!c) continue;
      const st: CellState = s.signed ? "signed" : s.images > 0 ? "captured" : "started";
      if (rank[st] >= rank[c.state]) cells[s.timepoint] = { state: st, session_id: s.session_id };
    }
    const reached = Math.max(-1, ...list.map((s) => timepointRank(s.timepoint)));
    const nextStep = STUDY_LADDER.find((l) => l.tp !== "pre" && timepointRank(l.tp) > reached && cells[l.tp].state === "none");
    out.push({ subject_id, cells, surgery, next: nextStep && surgery ? { tp: nextStep.tp, due: addDays(surgery, nextStep.day) } : null });
  }
  return out;
}

/** Share of subjects with a pre-op visit who were also seen at each later visit (follow-up retention). */
export function retention(matrix: MatrixRow[]): { tp: string; n: number; of: number }[] {
  const base = matrix.filter((m) => m.cells.pre.state !== "none");
  return STUDY_LADDER.filter((l) => l.tp !== "pre").map((l) => ({ tp: l.tp, of: base.length, n: base.filter((m) => m.cells[l.tp].state !== "none").length }));
}

/** Today's date (YYYY-MM-DD) in India time, used to decide which visits are overdue. */
export function todayIST(): string {
  return new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
}
