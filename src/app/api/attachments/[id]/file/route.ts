import { audit, env, handle, HttpError, requireUser } from "@/lib/server/context";
import { getPhoto } from "@/lib/server/photos";
import { ensureClinicalSchema } from "@/lib/server/schema";
import { eraseAttachmentFile } from "@/lib/server/erasure";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (req: Request, { params }: Ctx) => {
  const user = await requireUser(req);
  await ensureClinicalSchema();
  const { id } = await params;
  const a = await env().DB.prepare("SELECT storage_key, file_name, mime, subject_id FROM attachments WHERE id = ? AND deleted_at IS NULL")
    .bind(id).first<{ storage_key: string; file_name: string; mime: string; subject_id: string }>();
  if (!a) throw new HttpError(404, "Record not found");
  const body = await getPhoto(a.storage_key);
  if (!body) throw new HttpError(404, "Record file missing");
  await audit(user.email, "view_record", "attachment", id);
  return new Response(body, {
    headers: {
      "Content-Type": a.mime,
      "Content-Disposition": `inline; filename="${a.file_name.replace(/"/g, "")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      // Images are locked down fully; the browser's own PDF viewer needs to run, so PDFs keep the app-wide policy.
      ...(a.mime === "application/pdf" ? {} : { "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox" }),
    },
  });
});

/** Withdraw an uploaded record: hidden from the app; the audit trail keeps the event. */
export const DELETE = handle(async (req: Request, { params }: Ctx) => {
  const user = await requireUser(req, ["admin", "surgeon", "staff"]);
  await ensureClinicalSchema();
  const { id } = await params;
  const db = env().DB;
  const a = await db.prepare("SELECT created_by, session_id, subject_id, storage_key FROM attachments WHERE id = ? AND deleted_at IS NULL").bind(id).first<{ created_by: string; session_id: string | null; subject_id: string; storage_key: string }>();
  if (!a) throw new HttpError(404, "Record not found");
  if (a.created_by !== user.email && user.role !== "admin") throw new HttpError(403, "Only the uploader or an admin can withdraw this");
  await eraseAttachmentFile(a.storage_key);
  await db.prepare("UPDATE attachments SET deleted_at = datetime('now'), extracted_text = NULL WHERE id = ?").bind(id).run();
  await audit(user.email, "withdraw_record", a.session_id ? "session" : "subject", a.session_id ?? a.subject_id, { attachment: id, file_removed: true });
  return Response.json({ ok: true });
});
