import "server-only";
import { env } from "@/lib/server/context";
import { CLINICAL_SCHEMA, UPGRADE_COLUMNS } from "@/lib/server/schema-sql";

let ready: Promise<void> | null = null;

async function addColumn(sql: string) {
  try { await env().DB.prepare(sql).run(); } catch { /* column already exists */ }
}

/** Creates the clinical tables if they are missing (once per worker instance). */
export function ensureClinicalSchema(): Promise<void> {
  if (!ready) {
    const db = env().DB;
    ready = db.batch(CLINICAL_SCHEMA.map((s) => db.prepare(s)))
      .then(async () => { for (const sql of UPGRADE_COLUMNS) await addColumn(sql); })
      .then(() => undefined)
      .catch((e) => { ready = null; throw e; });
  }
  return ready;
}
