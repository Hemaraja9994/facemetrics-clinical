import { audit, handle, HttpError, readJson } from "@/lib/server/context";
import { createSession, sessionCookie, useSetupToken } from "@/lib/server/auth";
import { passwordProblem } from "@/lib/server/password";

/** Sets a password from a one-time setup link, then signs the user in. */
export const POST = handle(async (req: Request) => {
  const { token, password } = await readJson<{ token?: unknown; password?: unknown }>(req);
  if (typeof token !== "string" || token.length < 20 || token.length > 100) throw new HttpError(400, "This link is invalid. Ask an admin for a new one.");
  const problem = passwordProblem(password);
  if (problem) throw new HttpError(400, problem);
  const email = await useSetupToken(token, password as string);
  await audit(email, "password_set", "user", email, { via: "setup_link" });
  const session = await createSession(email);
  return Response.json({ ok: true }, { headers: { "Set-Cookie": sessionCookie(session) } });
});
