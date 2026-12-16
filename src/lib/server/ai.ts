import "server-only";
import { env, HttpError } from "@/lib/server/context";
import { getSettings } from "@/lib/server/settings";

type Run = (model: string, input: Record<string, unknown>) => Promise<unknown>;

/** True when no Workers AI binding exists but local development may use sample answers. */
export function devSamples(): boolean {
  const e = env();
  return !e.AI && e.ALLOW_DEV_AUTH === "true";
}

export function aiAvailable(): boolean {
  return !!env().AI || devSamples();
}

/** The Workers AI runner, after checking that an admin has not switched AI off. */
export async function aiRunner(): Promise<{ run: Run; dev: boolean; mode: "research" | "clinic" }> {
  const s = await getSettings();
  if (!s.ai_enabled) throw new HttpError(403, "An admin has switched AI off for this app");
  const ai = env().AI as unknown as { run: Run } | undefined;
  if (ai) return { run: (m, i) => ai.run(m, i), dev: false, mode: s.mode };
  if (devSamples()) return { run: devRun, dev: true, mode: s.mode };
  throw new HttpError(503, "The AI service is not connected on this server");
}

/** Local development only: fixed sample answers so the screens can be tried without a Cloudflare account. */
async function devRun(model: string): Promise<unknown> {
  if (model.includes("whisper")) return { text: "Development sample: patient reports mild nasal obstruction on the right, more at night." };
  return {
    response: JSON.stringify({
      interpretation: "Development sample. Measurements are within about one standard deviation of the loaded reference except where noted; frontal symmetry is mildly reduced.",
      provisional_diagnosis: "Development sample: mild dorsal convexity, for clinician confirmation.",
      differential: "Development sample: soft-tissue variation; positional asymmetry in the photograph.",
      plan: "Development sample: review standardised photographs at the next visit; consider clinical airway assessment.",
    }),
  };
}
