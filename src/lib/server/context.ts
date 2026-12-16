import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";

export function env(): CloudflareEnv {
  return getCloudflareContext().env;
}

export type Role = "admin" | "surgeon" | "staff";
export interface User { email: string; displayName: string | null; username: string | null; role: Role; mustChangePassword?: boolean }

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

/**
 * Identity: by default the app's own email + password login (session cookie,
 * see src/lib/server/auth.ts). If AUTH_MODE="access", Cloudflare Access is used
 * instead and its verified e-mail header is trusted. Either way the user must
 * exist and be active in the `users` table, which assigns the role.
 * For local development only, ALLOW_DEV_AUTH=true uses DEV_USER_EMAIL.
 */
export async function requireUser(req: Request, roles?: Role[], opts?: { allowPasswordChange?: boolean }): Promise<User> {
  const e = env();
  const { readCookie, sha256, SESSION_COOKIE } = await import("@/lib/server/auth");
  let email: string | null = null;
  if (e.AUTH_MODE === "access") {
    email = req.headers.get("cf-access-authenticated-user-email");
  } else {
    const token = readCookie(req, SESSION_COOKIE);
    if (token) {
      const s = await e.DB.prepare("SELECT email FROM auth_sessions WHERE token_hash = ? AND expires_at > datetime('now')")
        .bind(await sha256(token)).first<{ email: string }>();
      email = s?.email ?? null;
    }
  }
  if (!email && e.ALLOW_DEV_AUTH === "true") email = e.DEV_USER_EMAIL;
  if (!email) throw new HttpError(401, "Not signed in");
  const row = await e.DB.prepare("SELECT email, display_name, username, role, must_change_password FROM users WHERE email = ? AND active = 1")
    .bind(email.toLowerCase()).first<{ email: string; display_name: string | null; username: string | null; role: Role; must_change_password: number }>();
  if (!row) throw new HttpError(403, "Account not authorised for FaceMetrics");
  if (row.must_change_password && !opts?.allowPasswordChange) throw new HttpError(403, "Please change your temporary password first (Account page)");
  if (roles && !roles.includes(row.role)) throw new HttpError(403, "Insufficient role");
  return { email: row.email, displayName: row.display_name, username: row.username, role: row.role, mustChangePassword: !!row.must_change_password };
}

export async function audit(actor: string, action: string, entityType: string, entityId: string, detail?: unknown) {
  await env().DB.prepare("INSERT INTO audit_log (actor, action, entity_type, entity_id, detail_json) VALUES (?, ?, ?, ?, ?)")
    .bind(actor, action, entityType, entityId, detail === undefined ? null : JSON.stringify(detail)).run();
}

/** Wrap a route handler: maps HttpError to JSON responses and never leaks stack traces. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (err) {
      if (err instanceof HttpError) return Response.json({ error: err.message }, { status: err.status });
      console.error(JSON.stringify({ level: "error", msg: "unhandled", err: String(err) }));
      return Response.json({ error: "Internal error" }, { status: 500 });
    }
  };
}

const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // no 0/O/1/I
export function newId(prefix: string, len = 8): string {
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return `${prefix}-${Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("")}`;
}

export async function readJson<T>(req: Request): Promise<T> {
  try { return (await req.json()) as T; } catch { throw new HttpError(400, "Invalid JSON body"); }
}

export function str(v: unknown, max = 2000): string | null {
  if (v === undefined || v === null || v === "") return null;
  if (typeof v !== "string") throw new HttpError(400, "Expected text");
  if (v.length > max) throw new HttpError(400, "Text too long");
  return v;
}
