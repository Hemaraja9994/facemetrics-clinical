import { audit, env, handle, HttpError, newId, readJson, requireUser, str } from "@/lib/server/context";
import { ensureClinicalSchema } from "@/lib/server/schema";
import { putPhoto } from "@/lib/server/photos";
import { SIMULATION_WATERMARK } from "@/lib/legal";

export const GET = handle(async (req: Request) => {
  await requireUser(req);
  await ensureClinicalSchema();
  const url = new URL(req.url);
  const session = url.searchParams.get("session");
  const subject = url.searchParams.get("subject");
  if (!session && !subject) throw new HttpError(400, "Give a subject or a session");
  const { results } = await env().DB.prepare(
    `SELECT id, subject_id, session_id, kind, version, title, notes, data_json, preview_key, include_in_report, follow_up_on, created_by, created_at
     FROM counselling_records WHERE ${session ? "session_id" : "subject_id"} = ? AND deleted_at IS NULL ORDER BY created_at DESC`)
    .bind(session ?? subject).all();
  return Response.json(results);
});

export const POST = handle(async (req: Request) => {
  const user = await requireUser(req, ["admin", "surgeon"]);
  await ensureClinicalSchema();
  const b = await readJson<{
    session_id: string; kind: "simulator" | "dynamic"; title?: string; notes?: string;
    data: unknown; preview_png?: string; include_in_report?: boolean; follow_up_on?: string;
  }>(req);
  if (b.kind !== "simulator" && b.kind !== "dynamic") throw new HttpError(400, "Unknown counselling type");
  const db = env().DB;
  const s = await db.prepare("SELECT s.id, s.subject_id FROM sessions s JOIN subjects p ON p.id = s.subject_id WHERE s.id = ? AND p.deleted_at IS NULL")
    .bind(b.session_id).first<{ id: string; subject_id: string }>();
  if (!s) throw new HttpError(404, "Session not found");
  const last = await db.prepare("SELECT MAX(version) AS v FROM counselling_records WHERE session_id = ? AND kind = ?")
    .bind(s.id, b.kind).first<{ v: number | null }>();
  const version = (last?.v ?? 0) + 1;
  const id = newId("CN", 10);
  let previewKey: string | null = null;
  if (b.preview_png?.startsWith("data:image/")) {
    const raw = b.preview_png.split(",")[1] ?? "";
    const bin = Uint8Array.from(atob(raw), (c) => c.charCodeAt(0));
    if (bin.byteLength > 1_500_000) throw new HttpError(400, "Preview image is too large");
    previewKey = `counselling/${s.subject_id}/${id}.jpg`;
    await putPhoto(previewKey, new File([bin], `${id}.jpg`, { type: "image/jpeg" }), { counselling: id });
  }
  await db.prepare(
    `INSERT INTO counselling_records (id, subject_id, session_id, kind, version, title, notes, data_json, preview_key, include_in_report, follow_up_on, created_by)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`)
    .bind(id, s.subject_id, s.id, b.kind, version, str(b.title, 200) ?? `${b.kind} v${version}`, str(b.notes, 4000),
      JSON.stringify({ ...(typeof b.data === "object" && b.data ? b.data : {}), watermark: SIMULATION_WATERMARK }),
      previewKey, b.include_in_report ? 1 : 0, b.follow_up_on && /^\d{4}-\d{2}-\d{2}$/.test(b.follow_up_on) ? b.follow_up_on : null, user.email).run();
  await audit(user.email, "save_counselling", "session", s.id, { record: id, kind: b.kind, version });
  return Response.json({ id, version }, { status: 201 });
});

export const PATCH = handle(async (req: Request) => {
  const user = await requireUser(req, ["admin", "surgeon"]);
  await ensureClinicalSchema();
  const b = await readJson<{ id: string; include_in_report?: boolean }>(req);
  if (!b.id) throw new HttpError(400, "Missing id");
  const r = await env().DB.prepare("UPDATE counselling_records SET include_in_report = ? WHERE id = ? AND deleted_at IS NULL")
    .bind(b.include_in_report ? 1 : 0, b.id).run();
  if (!r.meta.changes) throw new HttpError(404, "Counselling record not found");
  await audit(user.email, "update_counselling", "counselling", b.id, { include_in_report: !!b.include_in_report });
  return Response.json({ ok: true });
});
