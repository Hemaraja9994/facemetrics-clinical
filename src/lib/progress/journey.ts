import { landmarksForView } from "../landmarks/catalog";
import { MODULE_BY_ID, TIMEPOINTS } from "../modules/registry";
import type { ModuleId, ViewId } from "../types";

/** One photo of a session as the progress endpoint reports it. */
export interface ProgressImage { id: string; view: ViewId; checked: boolean }

/** One session as the progress endpoint reports it. */
export interface SessionProgressRow {
  id: string; subject_id: string; module: ModuleId; timepoint: string; days_from_surgery: number | null; created_at: string; created_by: string;
  images: ProgressImage[]; assessed: boolean; signed: boolean;
}

export interface SubjectProgressRow { subject_id: string; case_history: boolean; sessions: SessionProgressRow[] }

export type StepState = "done" | "current" | "todo";
export type StepId = "register" | "history" | "capture" | "landmarks" | "report" | "followup";
export interface JourneyStep { id: StepId; label: string; state: StepState; detail: string; href: string }

export interface SessionSummary {
  /** Standard views of the module that have a photo, and how many there are. */
  captured: number; required: number;
  /** Next standard view without a photo. */
  nextView: ViewId | null;
  /** Photos whose landmarks a clinician has checked (views without landmarks count as checked). */
  checked: number; photos: number;
  /** First photo still to be checked. */
  nextImage: string | null;
  assessed: boolean; signed: boolean;
  /** 0..1 completion of this session: photos, landmark checks, assessment, sign-off. */
  completion: number;
  complete: boolean;
}

/** Latest photo per view; a retake replaces the earlier photo for progress. */
function latestByView(images: ProgressImage[]): Map<ViewId, ProgressImage> {
  const m = new Map<ViewId, ProgressImage>();
  for (const im of images) m.set(im.view, im);
  return m;
}

export function summariseSession(s: SessionProgressRow): SessionSummary {
  const mod = MODULE_BY_ID[s.module];
  const views = mod?.views ?? [];
  const latest = latestByView(s.images);
  const captured = views.filter((v) => latest.has(v)).length;
  const nextView = views.find((v) => !latest.has(v)) ?? null;
  const photos = [...latest.values()];
  const isChecked = (im: ProgressImage) => im.checked || landmarksForView(im.view).length === 0;
  const checked = photos.filter(isChecked).length;
  const nextImage = photos.find((im) => !isChecked(im))?.id ?? null;
  const parts = [
    views.length ? captured / views.length : 0,
    photos.length ? checked / photos.length : 0,
    s.assessed ? 1 : 0,
    s.signed ? 1 : 0,
  ];
  const completion = parts.reduce((a, b) => a + b, 0) / parts.length;
  return { captured, required: views.length, nextView, checked, photos: photos.length, nextImage, assessed: s.assessed, signed: s.signed, completion, complete: completion >= 0.999 };
}

/** Rank of a timepoint for ordering (pre first, then post-op days, then months); unknown ones last. */
export function timepointRank(tp: string): number {
  const i = TIMEPOINTS.indexOf(tp);
  return i < 0 ? TIMEPOINTS.length : i;
}

/** Where to go next in a session: the first unfinished thing, in workflow order. */
export function nextAction(s: SessionProgressRow, sum = summariseSession(s)): { label: string; href: string } {
  if (sum.nextView) return { label: "Capture next view", href: `/sessions/${s.id}/capture/${sum.nextView}` };
  if (sum.nextImage) return { label: "Check landmarks", href: `/images/${sum.nextImage}` };
  if (!s.assessed) return { label: "Write the assessment", href: `/sessions/${s.id}#assessment` };
  if (!s.signed) return { label: "Sign the report", href: `/sessions/${s.id}/report#signoff` };
  return { label: "Open the session", href: `/sessions/${s.id}` };
}

/**
 * The patient journey for one session: Register → History → Capture → Landmarks → Report → Follow-ups.
 * The first step not done is "current"; later ones are "todo".
 */
export function journeySteps(subject: SubjectProgressRow, sessionId?: string | null): JourneyStep[] {
  const sessions = [...subject.sessions].sort((a, b) => timepointRank(a.timepoint) - timepointRank(b.timepoint) || a.created_at.localeCompare(b.created_at));
  const s = (sessionId ? sessions.find((x) => x.id === sessionId) : null) ?? sessions[sessions.length - 1] ?? null;
  const sum = s ? summariseSession(s) : null;
  const sid = subject.subject_id;
  const later = s ? sessions.filter((x) => timepointRank(x.timepoint) > timepointRank(s.timepoint)).length : 0;
  const post = sessions.filter((x) => x.timepoint !== "pre").length;
  const raw: { id: StepId; label: string; done: boolean; detail: string; href: string }[] = [
    { id: "register", label: "Register", done: true, detail: sid, href: `/subjects/${sid}` },
    { id: "history", label: "History", done: subject.case_history, detail: subject.case_history ? "Case history saved" : "No case history yet", href: `/subjects/${sid}#case-history` },
    { id: "capture", label: "Capture", done: !!sum && sum.required > 0 && sum.captured === sum.required,
      detail: sum ? `${sum.captured} of ${sum.required} views` : "No session yet",
      href: s ? (sum?.nextView ? `/sessions/${s.id}/capture/${sum.nextView}` : `/sessions/${s.id}#views`) : `/subjects/${sid}#new-session` },
    { id: "landmarks", label: "Landmarks", done: !!sum && sum.photos > 0 && sum.checked === sum.photos,
      detail: sum ? (sum.photos ? `${sum.checked} of ${sum.photos} checked` : "No photos yet") : "No session yet",
      href: s ? (sum?.nextImage ? `/images/${sum.nextImage}` : `/sessions/${s.id}#views`) : `/subjects/${sid}` },
    { id: "report", label: "Report", done: !!s && s.signed,
      detail: !s ? "No session yet" : s.signed ? "Signed" : s.assessed ? "Ready to sign" : "Assessment not written",
      href: s ? (s.assessed ? `/sessions/${s.id}/report#signoff` : `/sessions/${s.id}#assessment`) : `/subjects/${sid}` },
    { id: "followup", label: "Follow-ups", done: later > 0,
      detail: post ? `${post} post-op ${post === 1 ? "visit" : "visits"}` : "None yet",
      href: `/subjects/${sid}/tracking` },
  ];
  let seenCurrent = false;
  return raw.map((r) => {
    let state: StepState = r.done ? "done" : "todo";
    if (!r.done && !seenCurrent) { state = "current"; seenCurrent = true; }
    return { id: r.id, label: r.label, state, detail: r.detail, href: r.href };
  });
}

/** The session most worth reopening: newest unfinished one, preferring the current user's own. */
export function sessionToContinue(rows: SessionProgressRow[], me?: string | null): SessionProgressRow | null {
  const open = rows.filter((s) => !summariseSession(s).complete).sort((a, b) => b.created_at.localeCompare(a.created_at));
  return (me ? open.find((s) => s.created_by === me) : null) ?? open[0] ?? null;
}

const TP_LABEL: Record<string, string> = { pre: "Pre-op", pod1: "Day 1", pod3: "Day 3", pod7: "Day 7", pod14: "Day 14", m1: "1 month", m3: "3 months", m6: "6 months", m12: "12 months" };
/** Plain label for a timepoint code ("m3" → "3 months"); unknown codes are shown as typed. */
export const timepointLabel = (tp: string): string => TP_LABEL[tp] ?? tp;
/** Short label for small spaces ("m3" → "3 mo"). */
export const timepointShort = (tp: string): string => (TP_LABEL[tp] ?? tp).replace(" months", " mo").replace(" month", " mo").replace("Pre-op", "Pre");
