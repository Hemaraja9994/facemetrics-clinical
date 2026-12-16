import { audit, env, handle, HttpError, newId, readJson, requireUser, str } from "@/lib/server/context";
import type { Landmark } from "@/lib/types";
import { CONFIDENCE_METHOD } from "@/lib/landmarks/confidence";
import { MAPPING_VERSION } from "@/lib/landmarks/catalog";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Save a landmark set. Every save creates a NEW version linked to its parent:
 * nothing is overwritten, so the full correction history is auditable.
 * Clinician corrections require a reason.
 */
export const POST = handle(async (req: Request, { params }: Ctx) => {
  const user = await requireUser(req, ["admin", "surgeon", "staff"]);
  const { id } = await params;
  const b = await readJson<{ landmarks: Landmark[]; mesh?: [number, number][]; source: "auto" | "clinician"; parent_id?: string; reason?: string; model_version?: string }>(req);
  if (b.mesh !== undefined && (!Array.isArray(b.mesh) || b.mesh.length > 478 || b.mesh.some((m) => !Array.isArray(m) || m.length !== 2 || !m.every(Number.isFinite)))) throw new HttpError(400, "Invalid mesh");
  if (!Array.isArray(b.landmarks) || b.landmarks.length > 200) throw new HttpError(400, "Invalid landmarks");
  for (const l of b.landmarks) {
    if (typeof l.id !== "string" || !Number.isFinite(l.x) || !Number.isFinite(l.y)) throw new HttpError(400, "Invalid landmark entry");
  }
  if (b.source === "clinician" && !b.reason) throw new HttpError(400, "A reason is required for clinician corrections");
  if (b.source === "clinician" && user.role === "staff") throw new HttpError(403, "Only surgeons can correct landmarks");
  const img = await env().DB.prepare("SELECT id FROM images WHERE id = ? AND deleted_at IS NULL").bind(id).first();
  if (!img) throw new HttpError(404, "Image not found");
  let meshJson: string | null = b.mesh ? JSON.stringify(b.mesh.map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10])) : null;
  if (!meshJson && b.parent_id) {
    // a clinician correction keeps the mesh of the automatic set it was derived from
    const parent = await env().DB.prepare("SELECT mesh_json FROM landmark_sets WHERE id = ? AND image_id = ?").bind(b.parent_id, id).first<{ mesh_json: string | null }>();
    meshJson = parent?.mesh_json ?? null;
  }
  const lid = newId("LS", 10);
  await env().DB.prepare(
    "INSERT INTO landmark_sets (id, image_id, parent_id, source, model_version, mapping_version, confidence_method, landmarks_json, mesh_json, reason, created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
    .bind(lid, id, b.parent_id ?? null, b.source, str(b.model_version, 200), MAPPING_VERSION, CONFIDENCE_METHOD, JSON.stringify(b.landmarks), meshJson, str(b.reason, 1000), user.email).run();
  const moved = b.landmarks.filter((l) => l.source !== "auto").map((l) => l.id);
  await audit(user.email, b.source === "auto" ? "auto_landmarks" : "correct_landmarks", "image", id, { landmark_set: lid, parent: b.parent_id ?? null, changed: moved, reason: b.reason ?? null });
  return Response.json({ id: lid }, { status: 201 });
});
