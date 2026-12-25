/** Multi-region reference presets. Citations stay on each reference row. */

export interface RegionPreset {
  id: string;
  label: string;
  help: string;
  /** Population strings that belong to this preset. Empty means "all references". */
  populations: string[];
}

export const REGION_PRESETS: RegionPreset[] = [
  {
    id: "all",
    label: "All references",
    help: "Show every loaded reference row.",
    populations: [],
  },
  {
    id: "south-india",
    label: "South Indian / Indian",
    help: "Published Indian and South Indian adult values, plus clinician-entered Indian rows.",
    populations: [],
  },
  {
    id: "global-aesthetic",
    label: "Global / Aesthetic ideals",
    help: "Textbook aesthetic ranges. These are surgical guides, not population averages.",
    populations: ["Aesthetic ideal (textbook)", "Aesthetic reference (master table)"],
  },
];

export function matchesRegion(population: string, presetId: string): boolean {
  if (!presetId || presetId === "all") return true;
  if (presetId === "global-aesthetic") {
    return /aesthetic|ideal|textbook|master table/i.test(population);
  }
  if (presetId === "south-india") {
    return /india|kerala|mangaluru|nagpur|south/i.test(population) && !/aesthetic ideal/i.test(population);
  }
  return population === presetId;
}
