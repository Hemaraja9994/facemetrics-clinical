import { aiErrorMessage, DICTATION_LANGUAGES, DICTATION_PROMPT, SPEECH_MODEL } from "@/lib/ai";
import { aiRunner } from "@/lib/server/ai";
import { audit, handle, HttpError, requireUser } from "@/lib/server/context";

const MAX_BYTES = 8 * 1024 * 1024; // a few minutes of compressed speech

function toBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

/** Speech to text with Whisper on the clinic's own Cloudflare account. The audio is not stored. */
export const POST = handle(async (req: Request) => {
  const user = await requireUser(req);
  const { run, dev } = await aiRunner();
  const form = await req.formData().catch(() => { throw new HttpError(400, "Expected a recording"); });
  const audio = form.get("audio");
  if (!(audio instanceof File) || audio.size === 0) throw new HttpError(400, "No recording received");
  if (audio.size > MAX_BYTES) throw new HttpError(413, "The recording is too long. Please dictate in shorter parts.");
  const lang = String(form.get("language") ?? "");
  const language = DICTATION_LANGUAGES.some((l) => l.code === lang) ? lang : undefined;
  let out: { text?: string };
  try {
    out = (await run(SPEECH_MODEL, {
      audio: toBase64(await audio.arrayBuffer()), task: "transcribe", vad_filter: true, condition_on_previous_text: false,
      ...(language ? { language } : {}), ...(language === "en" || !language ? { initial_prompt: DICTATION_PROMPT } : {}),
    })) as { text?: string };
  } catch (e) {
    const m = aiErrorMessage(e);
    throw new HttpError(m.status, m.message);
  }
  await audit(user.email, "dictation", "user", user.email, { bytes: audio.size, language: language ?? "auto", dev });
  return Response.json({ text: (out.text ?? "").trim() });
});
