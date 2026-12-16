import "server-only";
import { env, HttpError, SESSION_COOKIE } from "@/lib/server/context";
export { SESSION_COOKIE, sessionToken } from "@/lib/server/context";
import { hashPassword, randomToken, sha256Hex } from "@/lib/server/password";

export const SESSION_HOURS = 12;
export const SETUP_LINK_HOURS = 48;
export const MAX_FAILED_LOGINS = 5;
export const LOCK_MINUTES = 15;

export function sessionCookie(token: string): string {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_HOURS * 3600}`;
}
export function clearedSessionCookie(): string {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
}

/** Creates a signed-in session and returns the raw cookie token. */
export async function createSession(email: string): Promise<string> {
  const token = randomToken();
  const db = env().DB;
  await db.batch([
    db.prepare("DELETE FROM auth_sessions WHERE expires_at <= datetime('now')"),
    db.prepare(`INSERT INTO auth_sessions (token_hash, email, expires_at) VALUES (?, ?, datetime('now', '+${SESSION_HOURS} hours'))`)
      .bind(await sha256Hex(token), email),
  ]);
  return token;
}

export async function endSession(token: string | null) {
  if (!token) return;
  await env().DB.prepare("DELETE FROM auth_sessions WHERE token_hash = ?").bind(await sha256Hex(token)).run();
}

/** Issues a one-time password setup link token for an existing user. */
export async function createSetupToken(email: string, createdBy: string): Promise<string> {
  const token = randomToken();
  const db = env().DB;
  await db.batch([
    db.prepare("UPDATE setup_tokens SET used_at = datetime('now') WHERE email = ? AND used_at IS NULL").bind(email),
    db.prepare(`INSERT INTO setup_tokens (token_hash, email, created_by, expires_at) VALUES (?, ?, ?, datetime('now', '+${SETUP_LINK_HOURS} hours'))`)
      .bind(await sha256Hex(token), email, createdBy),
  ]);
  return token;
}

/** Consumes a setup token and sets the password. Signs the user out everywhere else. Returns the e-mail. */
export async function useSetupToken(token: string, password: string): Promise<string> {
  const db = env().DB;
  const tokenHash = await sha256Hex(token);
  const row = await db.prepare(
    "SELECT t.email FROM setup_tokens t JOIN users u ON u.email = t.email WHERE t.token_hash = ? AND t.used_at IS NULL AND t.expires_at > datetime('now') AND u.active = 1",
  ).bind(tokenHash).first<{ email: string }>();
  if (!row) throw new HttpError(400, "This link is invalid, used or expired. Ask an admin for a new one.");
  const hash = await hashPassword(password);
  await db.batch([
    db.prepare("UPDATE setup_tokens SET used_at = datetime('now') WHERE token_hash = ?").bind(tokenHash),
    db.prepare("UPDATE users SET password_hash = ?, failed_logins = 0, locked_until = NULL WHERE email = ?").bind(hash, row.email),
    db.prepare("DELETE FROM auth_sessions WHERE email = ?").bind(row.email),
  ]);
  return row.email;
}

export function setupUrl(req: Request, token: string): string {
  return `${new URL(req.url).origin}/setup#${token}`;
}
