import { audit, env, handle, HttpError, readJson, requireUser, str } from "@/lib/server/context";
import { ensureClinicalSchema } from "@/lib/server/schema";

const MAX_SIG = 200 * 1024;

/** The signed-in clinician's own profile, shown on the reports they sign. */
export const GET = handle(async (req: Request) => {
  const user = await requireUser(req);
  await ensureClinicalSchema();
  const p = await env().DB.prepare("SELECT full_name, designation, qualifications, registration_no, institution, signature_png, updated_at FROM clinician_profiles WHERE email = ?").bind(user.email).first();
  return Response.json(p ?? { full_name: user.displayName, designation: null, qualifications: null, registration_no: null, institution: null, signature_png: null, updated_at: null });
});

export const PUT = handle(async (req: Request) => {
  const user = await requireUser(req);
  await ensureClinicalSchema();
  const b = await readJson<Record<string, unknown>>(req);
  const sig = b.signature_png === null || b.signature_png === "" ? null : str(b.signature_png, Math.ceil(MAX_SIG * 1.4));
  if (sig && !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(sig)) throw new HttpError(400, "Signature must be a PNG image");
  const vals = [str(b.full_name, 120), str(b.designation, 120), str(b.qualifications, 200), str(b.registration_no, 60), str(b.institution, 160), sig];
  await env().DB.prepare(
    `INSERT INTO clinician_profiles (email, full_name, designation, qualifications, registration_no, institution, signature_png, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(email) DO UPDATE SET full_name = excluded.full_name, designation = excluded.designation, qualifications = excluded.qualifications,
       registration_no = excluded.registration_no, institution = excluded.institution, signature_png = excluded.signature_png, updated_at = excluded.updated_at`)
    .bind(user.email, ...vals).run();
  await audit(user.email, "profile_update", "user", user.email);
  return Response.json({ ok: true });
});
