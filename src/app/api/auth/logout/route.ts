import { env, handle } from "@/lib/server/context";
import { readCookie, sessionCookie, sha256, SESSION_COOKIE } from "@/lib/server/auth";

export const POST = handle(async (req: Request) => {
  const token = readCookie(req, SESSION_COOKIE);
  if (token) await env().DB.prepare("DELETE FROM auth_sessions WHERE token_hash = ?").bind(await sha256(token)).run();
  return Response.json({ ok: true }, { headers: { "Set-Cookie": sessionCookie("", 0) } });
});
