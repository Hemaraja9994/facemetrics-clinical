import { audit, env, handle, HttpError, requireUser } from "@/lib/server/context";
import { getPhoto } from "@/lib/server/photos";
import { ensureClinicalSchema } from "@/lib/server/schema";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (req: Request, { params }: Ctx) => {
  const user = await requireUser(req);
  await ensureClinicalSchema();
  const { id } = await params;
  const row = await env().DB.prepare("SELECT preview_key FROM counselling_records WHERE id = ? AND deleted_at IS NULL")
    .bind(id).first<{ preview_key: string | null }>();
  if (!row?.preview_key) throw new HttpError(404, "Preview not found");
  const body = await getPhoto(row.preview_key);
  if (!body) throw new HttpError(404, "Preview file missing");
  await audit(user.email, "view_counselling_preview", "counselling", id);
  return new Response(body, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, no-store" } });
});
