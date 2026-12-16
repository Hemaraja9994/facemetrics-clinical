import { handle } from "@/lib/server/context";
import { clearedSessionCookie, endSession, sessionToken } from "@/lib/server/auth";

export const POST = handle(async (req: Request) => {
  await endSession(sessionToken(req));
  return Response.json({ ok: true }, { headers: { "Set-Cookie": clearedSessionCookie() } });
});
