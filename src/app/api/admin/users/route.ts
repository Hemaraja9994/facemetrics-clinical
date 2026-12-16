import { audit, env, handle, HttpError, readJson, requireUser, type Role } from "@/lib/server/context";
import { createSetupToken, SETUP_LINK_HOURS, setupUrl } from "@/lib/server/auth";

const ROLES: Role[] = ["admin", "surgeon", "staff"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Admin: list users. */
export const GET = handle(async (req: Request) => {
  await requireUser(req, ["admin"]);
  const { results } = await env().DB.prepare(
    `SELECT email, display_name, role, active, created_at,
            CASE WHEN password_hash IS NULL THEN 0 ELSE 1 END AS has_password,
            CASE WHEN locked_until > datetime('now') THEN 1 ELSE 0 END AS locked
     FROM users ORDER BY active DESC, email`,
  ).all();
  return Response.json(results);
});

/**
 * Admin: add or update a user, and optionally issue a one-time password setup link.
 * Body: { email, display_name?, role, active?, setup_link?: boolean }
 */
export const POST = handle(async (req: Request) => {
  const admin = await requireUser(req, ["admin"]);
  const b = await readJson<{ email?: unknown; display_name?: unknown; role?: unknown; active?: unknown; setup_link?: unknown }>(req);
  const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
  if (!EMAIL_RE.test(email) || email.length > 254) throw new HttpError(400, "Enter a valid e-mail address");
  const role = b.role as Role;
  if (!ROLES.includes(role)) throw new HttpError(400, "Choose a role");
  const displayName = typeof b.display_name === "string" && b.display_name.trim() ? b.display_name.trim().slice(0, 120) : null;
  const active = b.active === false ? 0 : 1;
  if (email === admin.email && (role !== "admin" || active === 0)) throw new HttpError(400, "You cannot remove your own admin access");

  const db = env().DB;
  await db.prepare(
    `INSERT INTO users (email, display_name, role, active) VALUES (?, ?, ?, ?)
     ON CONFLICT(email) DO UPDATE SET display_name = COALESCE(excluded.display_name, users.display_name), role = excluded.role, active = excluded.active`,
  ).bind(email, displayName, role, active).run();
  if (!active) await db.prepare("DELETE FROM auth_sessions WHERE email = ?").bind(email).run();
  await audit(admin.email, "user_upsert", "user", email, { role, active: !!active });

  let link: string | null = null;
  if (b.setup_link === true && active) {
    link = setupUrl(req, await createSetupToken(email, admin.email));
    await audit(admin.email, "setup_link_issued", "user", email);
  }
  return Response.json({ ok: true, setup_url: link, setup_link_hours: SETUP_LINK_HOURS });
});
