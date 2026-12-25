import "server-only";
import { env } from "@/lib/server/context";
import { deletePhoto } from "@/lib/server/photos";
import { ensureClinicalSchema } from "@/lib/server/schema";

/** Permanently remove one subject's clinical rows and stored files. The audit trail is kept. */
export async function eraseSubject(subjectId: string): Promise<{ photos: number; attachments: number; counselling: number }> {
  await ensureClinicalSchema();
  const db = env().DB;
  const { results: images } = await db.prepare(
    "SELECT i.id, i.r2_key FROM images i JOIN sessions s ON s.id = i.session_id WHERE s.subject_id = ?").bind(subjectId)
    .all<{ id: string; r2_key: string }>();
  for (const img of images) {
    if (!img.r2_key.startsWith("local:")) await deletePhoto(img.r2_key);
  }
  const { results: atts } = await db.prepare("SELECT id, storage_key FROM attachments WHERE subject_id = ?").bind(subjectId)
    .all<{ id: string; storage_key: string }>();
  for (const a of atts) await deletePhoto(a.storage_key);
  const { results: counsel } = await db.prepare("SELECT id, preview_key FROM counselling_records WHERE subject_id = ?").bind(subjectId)
    .all<{ id: string; preview_key: string | null }>();
  for (const c of counsel) if (c.preview_key) await deletePhoto(c.preview_key);

  const imageIds = images.map((i) => i.id);
  const { results: sessions } = await db.prepare("SELECT id FROM sessions WHERE subject_id = ?").bind(subjectId).all<{ id: string }>();
  const sessionIds = sessions.map((s) => s.id);

  const stmts = [
    db.prepare("DELETE FROM counselling_records WHERE subject_id = ?").bind(subjectId),
    db.prepare("DELETE FROM attachments WHERE subject_id = ?").bind(subjectId),
    db.prepare("DELETE FROM clinical_records WHERE subject_id = ?").bind(subjectId),
    db.prepare("DELETE FROM prom_responses WHERE subject_id = ?").bind(subjectId),
    db.prepare("DELETE FROM photo_consents WHERE subject_id = ?").bind(subjectId),
  ];
  for (const sid of sessionIds) {
    stmts.push(db.prepare("DELETE FROM ai_drafts WHERE session_id = ?").bind(sid));
    stmts.push(db.prepare("DELETE FROM findings WHERE session_id = ?").bind(sid));
    stmts.push(db.prepare("DELETE FROM signoffs WHERE session_id = ?").bind(sid));
  }
  for (const iid of imageIds) {
    stmts.push(db.prepare("DELETE FROM measurement_sets WHERE image_id = ?").bind(iid));
    stmts.push(db.prepare("DELETE FROM landmark_sets WHERE image_id = ?").bind(iid));
    stmts.push(db.prepare("DELETE FROM reliability_ratings WHERE item_id IN (SELECT id FROM reliability_items WHERE image_id = ?)").bind(iid));
    stmts.push(db.prepare("DELETE FROM reliability_items WHERE image_id = ?").bind(iid));
  }
  stmts.push(db.prepare("DELETE FROM images WHERE session_id IN (SELECT id FROM sessions WHERE subject_id = ?)").bind(subjectId));
  stmts.push(db.prepare("DELETE FROM sessions WHERE subject_id = ?").bind(subjectId));
  stmts.push(db.prepare("DELETE FROM subjects WHERE id = ?").bind(subjectId));
  await db.batch(stmts);
  return { photos: images.length, attachments: atts.length, counselling: counsel.length };
}

/** Delete the stored file of one withdrawn attachment. */
export async function eraseAttachmentFile(storageKey: string): Promise<void> {
  await deletePhoto(storageKey);
}
