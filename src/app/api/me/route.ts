import { handle, requireUser } from "@/lib/server/context";

export const GET = handle(async (req: Request) => Response.json(await requireUser(req, undefined, { allowPasswordChange: true })));
