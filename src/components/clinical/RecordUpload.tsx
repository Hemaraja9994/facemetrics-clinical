"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FileText, FileUp, ImageIcon, Loader2, Trash2 } from "lucide-react";
import { api } from "@/lib/client/api";
import { useMe } from "@/lib/client/me";
import { formatDateTime } from "@/lib/dates";
import type { Extracted } from "@/lib/client/extract";
import { findPii, redactPii } from "@/lib/pii";

const ACCEPT = "application/pdf,image/jpeg,image/png,image/webp";
const MAX_BYTES = 10 * 1024 * 1024;

interface Attachment {
  id: string; file_name: string; mime: string; size_bytes: number; extraction_method: string;
  text_length: number | null; created_by: string; created_at: string;
}

type Stage = { name: string; stage: string; fraction?: number };

function size(n: number) { return n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`; }

/**
 * Drop zone for medical records (PDF or photo of a report). The text is read on this device,
 * shown for checking, then the file is stored in the clinic's own Cloudflare storage and the
 * text is added to the note being written.
 */
export default function RecordUpload({ sessionId, onText }: { sessionId: string; onText: (text: string, source: { attachment_id: string; name: string }) => void }) {
  const me = useMe();
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState<Stage | null>(null);
  const [pending, setPending] = useState<{ file: File; result: Extracted } | null>(null);
  const [list, setList] = useState<Attachment[]>([]);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");

  const load = useCallback(() => api<Attachment[]>(`/api/attachments?session=${sessionId}`).then(setList).catch(() => {}), [sessionId]);
  useEffect(() => { void load(); }, [load]);

  async function read(file: File) {
    setErr(""); setMsg(""); setPending(null);
    if (!ACCEPT.split(",").includes(file.type)) { setErr(`${file.name} is not a PDF, JPEG, PNG or WebP file.`); return; }
    if (file.size > MAX_BYTES) { setErr(`${file.name} is ${size(file.size)}. Records can be up to 10 MB.`); return; }
    setBusy({ name: file.name, stage: "Starting" });
    try {
      const { extractFromFile } = await import("@/lib/client/extract");
      const result = await extractFromFile(file, (stage, fraction) => setBusy({ name: file.name, stage, fraction }));
      setPending({ file, result });
    } catch {
      // Keep the record even when its text can't be read.
      setPending({ file, result: { text: "", method: "none" } });
    } finally { setBusy(null); }
  }

  async function upload(addText: boolean) {
    if (!pending) return;
    const { file, result } = pending;
    setBusy({ name: file.name, stage: "Saving the record" });
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("session_id", sessionId);
      fd.append("extracted_text", result.text);
      fd.append("extraction_method", result.method);
      const res = await api<{ id: string; file_name: string }>("/api/attachments", { method: "POST", body: fd });
      if (addText && result.text) onText(result.text, { attachment_id: res.id, name: res.file_name });
      setMsg(addText && result.text ? `${res.file_name} saved. Its text is in the note below for you to check.` : `${res.file_name} saved.`);
      setPending(null);
      void load();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(null); }
  }

  async function withdraw(id: string) {
    try { await api(`/api/attachments/${id}/file`, { method: "DELETE" }); void load(); } catch (e) { setErr((e as Error).message); }
  }

  const pct = busy?.fraction !== undefined ? Math.round(busy.fraction * 100) : undefined;

  return (
    <div className="space-y-3">
      <div
        className="drop-zone" data-over={over || undefined}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files?.[0]; if (f) void read(f); }}
      >
        <FileUp className="size-6 shrink-0 text-brand" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink">Drop a medical record here</p>
          <p className="text-xs text-muted">PDF, JPEG, PNG or WebP, up to 10 MB. The text is read on this device and you check it before it is saved.</p>
        </div>
        <button type="button" className="btn-secondary" disabled={!!busy} onClick={() => input.current?.click()}>Choose file</button>
        <input ref={input} type="file" accept={ACCEPT} className="sr-only" tabIndex={-1} aria-label="Choose a medical record to upload"
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void read(f); }} />
      </div>

      <div aria-live="polite" className="space-y-2">
        {busy && (
          <div className="flex items-center gap-3 text-sm text-ink">
            <Loader2 className="size-4 animate-spin text-brand" aria-hidden />
            <span className="min-w-0 flex-1 truncate">{busy.stage}: {busy.name}</span>
            {pct !== undefined && <span className="text-xs text-muted">{pct}%</span>}
          </div>
        )}
        {busy && pct !== undefined && (
          <div className="progress-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={busy.stage}>
            <div className="progress-fill" style={{ width: `${pct}%` }} />
          </div>
        )}
        {msg && <p className="text-sm text-emerald-800">{msg}</p>}
        {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
      </div>

      {pending && !busy && (
        <div className="extract-preview">
          <p className="text-sm font-semibold text-ink">{pending.file.name}</p>
          {pending.result.text && findPii(pending.result.text).length > 0 && (
            <div className="rounded-xl bg-amber-50 p-2 text-xs text-amber-950">
              <p>This text may contain names, phone numbers or hospital IDs. The stored file name is replaced with a coded name. You can redact the text before saving.</p>
              <button type="button" className="btn-secondary mt-2 !py-1 text-xs" onClick={() => setPending({ ...pending, result: { ...pending.result, text: redactPii(pending.result.text) } })}>Redact likely identifiers</button>
            </div>
          )}
          {pending.result.text ? (
            <>
              <p className="text-xs text-muted">
                {pending.result.method === "ocr" ? "Read from the image. Scanned text can have errors, so please check it." : "Read from the PDF's text."}
                {" "}{pending.result.text.length.toLocaleString("en-IN")} characters.
              </p>
              <pre className="extract-text">{pending.result.text.slice(0, 1500)}{pending.result.text.length > 1500 ? "\n…" : ""}</pre>
            </>
          ) : (
            <p className="text-xs text-muted">No readable text was found. You can still save the file with this session.</p>
          )}
          <div className="mt-2 flex flex-wrap gap-2">
            {pending.result.text && <button type="button" className="btn-primary" onClick={() => upload(true)}>Save and add text to note</button>}
            <button type="button" className="btn-secondary" onClick={() => upload(false)}>Save file only</button>
            <button type="button" className="btn-secondary" onClick={() => setPending(null)}>Cancel</button>
          </div>
        </div>
      )}

      {list.length > 0 && (
        <ul className="space-y-1.5" aria-label="Records saved with this session">
          {list.map((a) => (
            <li key={a.id} className="flex items-center gap-2 text-sm">
              {a.mime === "application/pdf" ? <FileText className="size-4 shrink-0 text-brand" aria-hidden /> : <ImageIcon className="size-4 shrink-0 text-brand" aria-hidden />}
              <a className="link min-w-0 flex-1 truncate" href={`/api/attachments/${a.id}/file`} target="_blank" rel="noreferrer">{a.file_name}</a>
              <span className="hidden text-xs text-muted sm:inline">{size(a.size_bytes)} · {formatDateTime(a.created_at)}</span>
              {(a.created_by === me?.email || me?.role === "admin") && (
                <button type="button" className="icon-btn" aria-label={`Withdraw ${a.file_name}`} title="Withdraw record" onClick={() => withdraw(a.id)}><Trash2 className="size-4" /></button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
