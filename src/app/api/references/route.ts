import { audit, env, handle, HttpError, newId, readJson, requireUser, str } from "@/lib/server/context";

/** Clinician-entered population reference ranges (kept separate from formulas and from aesthetic goals). */
export const GET = handle(async (req: Request) => {
  await requireUser(req);
  const { results } = await env().DB.prepare("SELECT * FROM reference_ranges WHERE active = 1 ORDER BY measurement_id, population").all();
  return Response.json(results);
});

export const POST = handle(async (req: Request) => {
  const user = await requireUser(req, ["admin", "surgeon"]);
  const b = await readJson<{ measurement_id: string; population: string; sex: string; mean: number; sd?: number; unit: string; method: string; n?: number; citation: string; doi?: string }>(req);
  if (!/^[a-z0-9_]{2,60}$/.test(b.measurement_id ?? "")) throw new HttpError(400, "Invalid measurement id");
  if (!["M", "F", "all"].includes(b.sex)) throw new HttpError(400, "Invalid sex");
  if (!["deg", "ratio", "mm", "%"].includes(b.unit)) throw new HttpError(400, "Invalid unit");
  if (!Number.isFinite(b.mean)) throw new HttpError(400, "Mean required");
  if (b.sd !== undefined && b.sd !== null && !(b.sd > 0)) throw new HttpError(400, "SD must be positive");
  if (!b.population || !b.method || !b.citation) throw new HttpError(400, "Population, method and citation are required");
  const id = newId("RR", 8);
  await env().DB.prepare("INSERT INTO reference_ranges (id, measurement_id, population, sex, mean, sd, unit, method, n, citation, doi, created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)")
    .bind(id, b.measurement_id, str(b.population, 200), b.sex, b.mean, b.sd ?? null, b.unit, str(b.method, 300), b.n ?? null, str(b.citation, 500), str(b.doi, 200), user.email).run();
  await audit(user.email, "create", "reference_range", id, b);
  return Response.json({ id }, { status: 201 });
});
