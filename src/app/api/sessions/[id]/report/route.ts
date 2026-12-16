import { audit, handle, requireUser } from "@/lib/server/context";
import { buildSessionReport } from "@/lib/server/report";

type Ctx = { params: Promise<{ id: string }> };

/** The session report: content, its hash, and any sign-offs (flagged when the report has changed since). */
export const GET = handle(async (req: Request, { params }: Ctx) => {
  const user = await requireUser(req);
  const { id } = await params;
  const report = await buildSessionReport(id, user.displayName || user.email);
  await audit(user.email, "view_report", "session", id);
  return Response.json(report, { headers: { "Cache-Control": "private, no-store" } });
});
