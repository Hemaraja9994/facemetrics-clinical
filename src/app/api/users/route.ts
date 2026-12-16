import { pickUsername, simplePassword, usernameStem } from "@/lib/accounts";
import { audit, env, handle, HttpError, readJson, requireUser, str, type Role } from "@/lib/server/context";
import { hashPassword, passwordProblem } from "@/lib/server/auth";

const ROLES: Role[] = ["admin", "surgeon", "staff"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Admin: list team accounts (never returns password data). */
export const GET = handle(async (req: Request) => {
  await requireUser(req, ["admin"]);
  const { results } = await env().DB.prepare(
    "SELECT email, username, display_name, role, active, must_change_password, (password_hash IS NOT NULL) AS has_password, created_at FROM users ORDER BY active DESC, email").all();
  return Response.json(results);
});

async function chooseUsername(stem: string): Promise<string> {
  const e = env();
  const taken = async (candidate: string) => !!(await e.DB.prepare("SELECT 1 FROM users WHERE lower(username) = ? OR lower(email) = ?").bind(candidate, candidate).first());
  for (let i = 0; i < 40; i++) {
    const candidate = pickUsername(stem, () => false);
    if (!(await taken(candidate))) return candidate;
  }
  for (let n = 100; n < 10000; n++) {
    const candidate = `${stem}${n}`;
    if (!(await taken(candidate))) return candidate;
  }
  throw new HttpError(409, "Could not allocate a username");
}

/** Admin: add a person. Name is required; email and role are optional. A username and password are generated. */
export const POST = handle(async (req: Request) => {
  const admin = await requireUser(req, ["admin"]);
  const b = await readJson<{ email?: string; display_name?: string; role?: Role; temp_password?: string }>(req);
  const name = str(b.display_name, 120);
  const stem = name ? usernameStem(name) : null;
  if (!name || !stem) throw new HttpError(400, "Name required");
  const role = (b.role ?? "staff") as Role;
  if (!ROLES.includes(role)) throw new HttpError(400, "Role must be admin, surgeon or staff");

  const rawEmail = String(b.email ?? "").trim().toLowerCase();
  if (rawEmail && (!EMAIL_RE.test(rawEmail) || rawEmail.length > 200)) throw new HttpError(400, "Valid email required");
  const e = env();
  if (rawEmail && await e.DB.prepare("SELECT 1 FROM users WHERE lower(email) = ?").bind(rawEmail).first()) throw new HttpError(409, "This email already has an account");

  const username = await chooseUsername(stem);
  const generated = b.temp_password === undefined || b.temp_password === "";
  const password = generated ? simplePassword() : String(b.temp_password);
  const problem = passwordProblem(password);
  if (problem) throw new HttpError(400, problem);
  const { hash, salt } = await hashPassword(password);
  const email = rawEmail || username;
  await e.DB.prepare("INSERT INTO users (email, username, display_name, role, password_hash, password_salt, must_change_password) VALUES (?,?,?,?,?,?,?)")
    .bind(email, username, name, role, hash, salt, generated ? 0 : 1).run();
  await audit(admin.email, "create", "user", email, { role, username });
  return Response.json({ ok: true, username, password, email: rawEmail || null, role, display_name: name }, { status: 201 });
});
