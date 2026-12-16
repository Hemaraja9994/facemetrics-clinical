import "server-only";
import { env } from "@/lib/server/context";
import { CLINICAL_SCHEMA } from "@/lib/server/schema-sql";

let ready: Promise<void> | null = null;

/** Creates the clinical tables if they are missing (once per worker instance). */
export function ensureClinicalSchema(): Promise<void> {
  if (!ready) {
    const db = env().DB;
    ready = db.batch(CLINICAL_SCHEMA.map((s) => db.prepare(s))).then(() => undefined).catch((e) => { ready = null; throw e; });
  }
  return ready;
}
