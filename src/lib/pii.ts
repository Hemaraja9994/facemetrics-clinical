/** Detect likely identifiers in OCR text and replace original upload names with coded names. */

export interface PiiHit { kind: "phone" | "email" | "hospital_id" | "name"; text: string }

const PHONE = /(?:\+?\d{1,3}[\s-]?)?(?:\(?\d{2,4}\)?[\s-]?)?\d{3,4}[\s-]?\d{4}/g;
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const HOSPITAL = /\b(?:UHID|MRN|IP(?:D)?|OP(?:D)?|Hosp(?:ital)?(?:\s*(?:No|ID|Number))?|Reg(?:istration)?(?:\s*No)?)\s*[:#-]?\s*[A-Z0-9/-]{3,}\b/gi;
const NAME_LINE = /\b(?:patient(?:'s)?\s*name|name of (?:the )?patient|pt\.?\s*name)\s*[:\-]\s*[A-Z][A-Za-z .'-]{2,60}/gi;

export function findPii(text: string): PiiHit[] {
  const hits: PiiHit[] = [];
  const add = (kind: PiiHit["kind"], re: RegExp) => {
    re.lastIndex = 0;
    for (const m of text.matchAll(re)) hits.push({ kind, text: m[0] });
  };
  add("phone", PHONE);
  add("email", EMAIL);
  add("hospital_id", HOSPITAL);
  add("name", NAME_LINE);
  return hits;
}

export function redactPii(text: string): string {
  return text
    .replace(EMAIL, "[email removed]")
    .replace(HOSPITAL, "[hospital ID removed]")
    .replace(NAME_LINE, "[name removed]")
    .replace(PHONE, "[phone removed]");
}

/** Coded file name: original names often contain the patient's name or hospital number. */
export function codedFileName(id: string, mime: string): string {
  const ext = mime === "application/pdf" ? "pdf" : mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
  return `${id}.${ext}`;
}
