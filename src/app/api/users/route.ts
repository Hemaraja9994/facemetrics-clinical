import { audit, env, handle, HttpError, readJson, requireUser, str, type Role } from "@/lib/server/context";
import { hashPassword, passwordProblem } from "@/lib/server/auth";

const ROLES: Role[] = ["admin", "surgeon", "staff"];

/** Admin: list team accounts (never returns password data). */
export const GET = handle(async (req: Request) => {
  await requireUser(req, ["admin"]);
  const { results } = await env().DB.prepare(
    "SELECT email, display_name, role, active, must_change_password, (password_hash IS NOT NULL) AS has_password, created_at FROM users ORDER BY active DESC, email").all();
  return Response.json(results);
});

/** Admin: add a team member with a temporary password they must change at first sign-in. */
export const POST = handle(async (req: Request) => {
  const admin = await requireUser(req, ["admin"]);
  const b = await readJson<{ email?: string; display_name?: string; role?: Role; temp_password?: string }>(req);
  const email = String(b.email ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) throw new HttpError(400, "Valid email required");
  if (!ROLES.includes(b.role as Role)) throw new HttpError(400, "Role must be admin, surgeon or staff");
  const problem = passwordProblem(b.temp_password);
  if (problem) throw new HttpError(400, problem);
  const e = env();
  if (await e.DB.prepare("SELECT 1 FROM users WHERE email = ?").bind(email).first()) throw new HttpError(409, "This email already has an account");
  const { hash, salt } = await hashPassword(b.temp_password as string);
  await e.DB.prepare("INSERT INTO users (email, display_name, role, password_hash, password_salt, must_change_password) VALUES (?,?,?,?,?,1)")
    .bind(email, str(b.display_name, 120), b.role, hash, salt).run();
  await audit(admin.email, "create", "user", email, { role: b.role });
  return Response.json({ ok: true }, { status: 201 });
});
