import "server-only";
import { env } from "@/lib/server/context";
import { ensureClinicalSchema } from "@/lib/server/schema";
import { currentConsent, type ConsentEntry } from "@/lib/consent";

export async function consentFor(subjectId: string) {
  await ensureClinicalSchema();
  const db = env().DB;
  const subject = await db.prepare("SELECT consent_photography, consent_publication, consent_research FROM subjects WHERE id = ? AND deleted_at IS NULL").bind(subjectId)
    .first<{ consent_photography: number; consent_publication: number; consent_research: number }>();
  if (!subject) return null;
  const { results } = await db.prepare("SELECT id, scope, status, signed_on, form_ref, note, recorded_by, recorded_at FROM photo_consents WHERE subject_id = ? ORDER BY recorded_at, id")
    .bind(subjectId).all<ConsentEntry>();
  return { history: results, current: currentConsent(results, subject) };
}
