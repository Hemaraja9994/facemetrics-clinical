/** Easy sign-in names and passwords for admin-created accounts. No secrets live here. */

const TITLES = /^(dr|mr|mrs|ms|prof)\.?$/i;

/** First given name, letters and digits only, without a leading title. */
export function usernameStem(displayName: string): string | null {
  const words = displayName.trim().split(/\s+/).filter(Boolean);
  const rest = words[0] && TITLES.test(words[0]) ? words.slice(1) : words;
  const stem = (rest[0] ?? "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 20);
  return stem || null;
}

/** firstname plus a short number, skipping any candidate the caller says is taken. */
export function pickUsername(stem: string, taken: (candidate: string) => boolean, rand: () => number = Math.random): string {
  for (let i = 0; i < 40; i++) {
    const candidate = `${stem}${10 + Math.floor(rand() * 90)}`;
    if (!taken(candidate)) return candidate;
  }
  for (let n = 100; n < 10000; n++) {
    const candidate = `${stem}${n}`;
    if (!taken(candidate)) return candidate;
  }
  throw new Error("Could not allocate a username");
}

const WORDS = ["amber", "brave", "cedar", "clear", "coral", "fresh", "happy", "light", "maple", "north", "ocean", "pearl", "plain", "quiet", "quick", "river", "solid", "sunny", "vivid"];

/** word-1234 style password: letters, a hyphen and four digits (10 characters). */
export function simplePassword(rand: () => number = Math.random): string {
  const word = WORDS[Math.floor(rand() * WORDS.length)] ?? "river";
  const digits = String(1000 + Math.floor(rand() * 9000));
  return `${word}-${digits}`;
}
