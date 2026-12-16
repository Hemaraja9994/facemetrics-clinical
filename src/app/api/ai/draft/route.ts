import { aiErrorMessage, DRAFT_MODEL, draftMessages, parseDraft } from "@/lib/ai";
import { aiLabel } from "@/lib/settings";
import { aiRunner } from "@/lib/server/ai";
import { audit, env, handle, HttpError, newId, readJson, requireUser } from "@/lib/server/context";
import { sessionReportContent } from "@/lib/server/report";

/**
 * Drafts interpretation, provisional diagnosis, differentials and plan for the clinician to edit.
 * Every draft is logged verbatim (model, mode, time) so it can be compared with the clinician's final text.
 */
export const POST = handle(async (req: Request) => {
  const user = await requireUser(req, ["admin", "surgeon"]);
  const b = await readJson<{ session_id?: string }>(req);
  if (!b.session_id) throw new HttpError(400, "Missing session");
  const { run, dev, mode } = await aiRunner();
  const content = await sessionReportContent(b.session_id);
  const messages = draftMessages(content);
  const prompt = JSON.stringify(messages);
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(prompt));
  const inputHash = [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, "0")).join("");
  let raw: unknown;
  try {
    const out = (await run(DRAFT_MODEL, { messages, max_tokens: 900, temperature: 0.2 })) as { response?: unknown };
    raw = out.response;
  } catch (e) {
    const m = aiErrorMessage(e);
    throw new HttpError(m.status, m.message);
  }
  let draft;
  try { draft = parseDraft(raw); } catch (e) { throw new HttpError(502, (e as Error).message); }
  const model = dev ? "development-sample" : DRAFT_MODEL;
  const id = newId("AD", 10);
  await env().DB.prepare("INSERT INTO ai_drafts (id, session_id, kind, model, mode, input_hash, output_json, created_by) VALUES (?,?,?,?,?,?,?,?)")
    .bind(id, b.session_id, "assessment", model, mode, inputHash, JSON.stringify(draft), user.email).run();
  await audit(user.email, "ai_draft", "session", b.session_id, { draft: id, model, mode });
  return Response.json({ draft_id: id, draft, model, label: aiLabel(mode) });
});
