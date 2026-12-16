import "server-only";
import { env } from "@/lib/server/context";

/** Password hashing: PBKDF2-SHA256 (Web Crypto). 100,000 iterations is the Workers maximum. */
const ITERATIONS = 100_000;
export const SESSION_COOKIE = "fm_session";
export const SESSION_HOURS = 12;
export const MAX_FAILED = 5;
export const LOCK_MINUTES = 15;

const toB64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b instanceof Uint8Array ? b : new Uint8Array(b))));
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function hashPassword(password: string, saltB64?: string): Promise<{ hash: string; salt: string }> {
  const salt = saltB64 ? fromB64(saltB64) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS }, key, 256);
  return { hash: toB64(bits), salt: toB64(salt) };
}

/** Constant-time comparison of two strings. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function verifyPassword(password: string, hash: string, salt: string): Promise<boolean> {
  return safeEqual((await hashPassword(password, salt)).hash, hash);
}

/** Returns a reason the password is not acceptable, or null when it is. */
export function passwordProblem(pw: unknown): string | null {
  if (typeof pw !== "string") return "Password required";
  if (pw.length < 10) return "Password must be at least 10 characters";
  if (pw.length > 200) return "Password too long";
  if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) return "Password must contain letters and numbers";
  return null;
}

export async function sha256(s: string): Promise<string> {
  return toB64(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
}

export function readCookie(req: Request, name: string): string | null {
  const raw = req.headers.get("cookie");
  if (!raw) return null;
  for (const part of raw.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return null;
}

export function sessionCookie(token: string, maxAgeSeconds: number): string {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAgeSeconds}`;
}

/** Creates a session and returns the Set-Cookie header value. */
export async function startSession(email: string): Promise<string> {
  const token = toB64(crypto.getRandomValues(new Uint8Array(32))).replace(/[+/=]/g, (c) => ({ "+": "-", "/": "_", "=": "" })[c]!);
  const e = env();
  await e.DB.batch([
    e.DB.prepare("DELETE FROM auth_sessions WHERE expires_at <= datetime('now')"),
    e.DB.prepare(`INSERT INTO auth_sessions (token_hash, email, expires_at) VALUES (?, ?, datetime('now', '+${SESSION_HOURS} hours'))`).bind(await sha256(token), email),
  ]);
  return sessionCookie(token, SESSION_HOURS * 3600);
}
