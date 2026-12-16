import { LANDMARKS, MAPPING_VERSION } from "@/lib/landmarks/catalog";
import { MODULES } from "@/lib/modules/registry";
import { PROTOCOL_VERSION } from "@/lib/measure/engine";

/** Builds docs/landmarks.md from the code, so the documentation cannot drift from the catalogue. */
export function landmarksMarkdown(): string {
  const esc = (s: string) => s.replace(/\|/g, "\\|");
  const out: string[] = [];
  out.push(`# Landmarks and measurement formulas`, "");
  out.push(`Generated from \`src/lib/landmarks/catalog.ts\` and \`src/lib/modules/*\`. Do not edit by hand; run \`npm run docs:landmarks\`.`, "");
  out.push(`Mapping version \`${MAPPING_VERSION}\` · protocol version \`${PROTOCOL_VERSION}\`.`, "");
  out.push("## Conventions", "");
  out.push("- **Patient right / left**: `_R` and `_L` always mean the patient's own side. In an un-mirrored frontal photograph the patient's right is on the image left. Offsets are signed **+ toward the patient's left**.");
  out.push("- **Coordinates** are stored in image pixels; every measurement is a pure function of those coordinates.");
  out.push("- **Millimetres** are reported only when the image carries a calibration (scale reference in the facial plane). Otherwise the value is suppressed, a normalised value is given and the flag `uncalibrated_mm_suppressed` is set.");
  out.push("- **Low confidence** (< 0.60) or occluded points are flagged for clinician review and never hidden. Clinician corrections override the model and are kept in the audit trail.");
  out.push("- Mesh indices refer to the 478-point MediaPipe Face Landmarker topology. Points without an index are placed by the clinician.", "");
  out.push("## Landmarks", "", "| id | Name | Abbr. | Side | Views | Mesh index | Quality | Definition |", "|---|---|---|---|---|---|---|---|");
  for (const l of LANDMARKS) {
    const mesh = l.mesh !== undefined ? String(l.mesh) : l.meshAvg ? `avg(${l.meshAvg.join(", ")})` : "clinician";
    out.push(`| \`${l.id}\` | ${esc(l.name)} | ${esc(l.abbreviation)} | ${l.side} | ${l.views.join(", ")} | ${mesh} | ${l.meshQuality ?? "—"} | ${esc(l.definition)} |`);
  }
  for (const m of MODULES) {
    out.push("", `## ${m.name}`, "", `Required views: ${m.views.join(", ")}.`, "", "| id | Measurement | Kind | Side | Views | Endpoints | Formula |", "|---|---|---|---|---|---|---|");
    for (const d of m.measurements) {
      const eps = [...new Set(d.views.flatMap((v) => (typeof d.endpoints === "function" ? d.endpoints(v) : d.endpoints)))];
      out.push(`| \`${d.id}\` | ${esc(d.name)} | ${d.kind} | ${d.side} | ${d.views.join(", ")} | ${eps.map((e) => `\`${e}\``).join(", ")} | ${esc(d.formula)} |`);
    }
  }
  return out.join("\n") + "\n";
}
