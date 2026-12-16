import { audit, env, handle, HttpError, newId, requireUser } from "@/lib/server/context";
import { putPhoto } from "@/lib/server/photos";
import { ensureClinicalSchema } from "@/lib/server/schema";

const MAX_BYTES = 10 * 1024 * 1024;
const TYPES: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

async function sha256Hex(buf: ArrayBuffer): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", buf);
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Lists a session's (or a subject's) uploaded medical records, without their file content. */
export const GET = handle(async (req: Request) => {
  await requireUser(req);
  await ensureClinicalSchema();
  const url = new URL(req.url);
  const session = url.searchParams.get("session");
  const subject = url.searchParams.get("subject");
  if (!session && !subject) throw new HttpError(400, "Give a subject or a session");
  const { results } = await env().DB.prepare(
    `SELECT id, subject_id, session_id, file_name, mime, size_bytes, extraction_method, LENGTH(extracted_text) AS text_length, created_by, created_at
     FROM attachments WHERE ${session ? "session_id" : "subject_id"} = ? AND deleted_at IS NULL ORDER BY created_at DESC`).bind(session ?? subject).all();
  return Response.json(results);
});

/**
 * Upload a medical record (PDF or image). Stored privately in this Cloudflare account's photo storage
 * and only served to signed-in users. Text is read on the clinician's device and sent with the file.
 */
export const POST = handle(async (req: Request) => {
  const user = await requireUser(req, ["admin", "surgeon", "staff"]);
  await ensureClinicalSchema();
  const form = await req.formData().catch(() => { throw new HttpError(400, "Expected a file upload"); });
  const file = form.get("file");
  if (!(file instanceof File)) throw new HttpError(400, "No file");
  if (!TYPES[file.type]) throw new HttpError(400, "Only PDF, JPEG, PNG or WebP files");
  if (file.size > MAX_BYTES) throw new HttpError(400, "File is larger than 10 MB");
  const sessionId = String(form.get("session_id") ?? "") || null;
  const db = env().DB;
  const s = sessionId
    ? await db.prepare("SELECT s.id, s.subject_id FROM sessions s JOIN subjects p ON p.id = s.subject_id WHERE s.id = ? AND p.deleted_at IS NULL").bind(sessionId).first<{ id: string; subject_id: string }>()
    : await db.prepare("SELECT NULL AS id, id AS subject_id FROM subjects WHERE id = ? AND deleted_at IS NULL").bind(String(form.get("subject_id") ?? "")).first<{ id: null; subject_id: string }>();
  if (!s) throw new HttpError(404, "Session or subject not found");
  const text = form.get("extracted_text");
  const extracted = typeof text === "string" && text.trim() ? text.slice(0, 200_000) : null;
  const method = String(form.get("extraction_method") ?? "");
  const buf = await file.arrayBuffer();
  const id = newId("AT", 10);
  const key = `att/${s.subject_id}/${id}.${TYPES[file.type]}`;
  const name = (file.name || `record.${TYPES[file.type]}`).replace(/[^\w.\- ()]+/g, "_").slice(0, 150);
  await putPhoto(key, new File([buf], name, { type: file.type }), { attachment: id, subject: s.subject_id });
  await db.prepare(
    `INSERT INTO attachments (id, subject_id, session_id, storage_key, file_name, mime, size_bytes, sha256, extracted_text, extraction_method, created_by)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    .bind(id, s.subject_id, s.id, key, name, file.type, file.size, await sha256Hex(buf), extracted, ["pdf-text", "ocr", "none"].includes(method) ? method : null, user.email).run();
  await audit(user.email, "upload_record", s.id ? "session" : "subject", s.id ?? s.subject_id, { attachment: id, mime: file.type, size: file.size });
  return Response.json({ id, file_name: name }, { status: 201 });
});
