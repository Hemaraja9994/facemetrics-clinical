/** Hands-free clinical voice commands. Matching is deliberately strict so background talk does not fire. */

export type VoiceCommand = "capture" | "next_view" | "retake" | "measure" | "save" | "stop";

const ALIASES: { cmd: VoiceCommand; phrases: string[] }[] = [
  { cmd: "capture", phrases: ["capture", "take photo", "take picture", "shoot"] },
  { cmd: "next_view", phrases: ["next view", "next", "next photo"] },
  { cmd: "retake", phrases: ["retake", "take again", "again"] },
  { cmd: "measure", phrases: ["measure", "measurements", "analyse", "analyze"] },
  { cmd: "save", phrases: ["save", "save photo"] },
  { cmd: "stop", phrases: ["stop", "stop listening", "cancel"] },
];

export function parseVoiceCommand(raw: string): VoiceCommand | null {
  const t = raw.toLowerCase().replace(/[^a-z\s]/g, " ").replace(/\s+/g, " ").trim();
  if (!t) return null;
  for (const row of ALIASES) {
    if (row.phrases.some((p) => t === p || t.endsWith(` ${p}`) || t.startsWith(`${p} `))) return row.cmd;
  }
  return null;
}

export function speechSupported(): boolean {
  if (typeof window === "undefined") return false;
  return "SpeechRecognition" in window || "webkitSpeechRecognition" in window;
}
