import "server-only";
import { env, HttpError } from "@/lib/server/context";
import { getSettings } from "@/lib/server/settings";

type Run = (model: string, input: Record<string, unknown>) => Promise<unknown>;

/** Local development only: sample answers when Workers AI is missing or AI_DEV_SAMPLES is set (never in production, where dev auth is off). */
export function devSamples(): boolean {
  const e = env();
  return e.ALLOW_DEV_AUTH === "true" && (!e.AI || e.AI_DEV_SAMPLES === "true");
}

export function aiAvailable(): boolean {
  return !!env().AI || devSamples();
}

/** The Workers AI runner, after checking that an admin has not switched AI off. */
export async function aiRunner(): Promise<{ run: Run; dev: boolean; mode: "research" | "clinic" }> {
  const s = await getSettings();
  if (!s.ai_enabled) throw new HttpError(403, "An admin has switched AI off for this app");
  const ai = env().AI as unknown as { run: Run } | undefined;
  if (devSamples()) return { run: devRun, dev: true, mode: s.mode };
  if (ai) return { run: (m, i) => ai.run(m, i), dev: false, mode: s.mode };
  throw new HttpError(503, "The AI service is not connected on this server");
}

/** Local development only: fixed sample answers so the screens can be tried without a Cloudflare account. */
async function devRun(model: string): Promise<unknown> {
  if (model.includes("whisper")) return { text: "Patient reports nasal blockage on the left, worse at night, with snoring. No bleeding." };
  return {
    response: JSON.stringify({
      interpretation: "Nasofrontal and nasolabial angles are within one standard deviation of the loaded reference. Dorsal convexity and a deviation of the nasal axis to the left are greater than expected, and frontal symmetry is mildly reduced.",
      provisional_diagnosis: "Post-traumatic dorsal hump with deviated nasal pyramid, for clinician confirmation.",
      differential: "Septal deviation contributing to the deviation; positional asymmetry in the photograph.",
      plan: "Confirm airway findings on endoscopy. Discuss septorhinoplasty with hump reduction and osteotomies. Repeat standardised photographs at the pre-operative visit.",
    }),
  };
}
