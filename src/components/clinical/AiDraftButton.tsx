"use client";

import { useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { api } from "@/lib/client/api";
import { useAppSettings } from "@/lib/client/settings";
import type { Draft } from "@/lib/ai";

/** Asks the AI for a first draft of the assessment. The clinician edits it; nothing is saved until they save. */
export default function AiDraftButton({ sessionId, onDraft }: { sessionId: string; onDraft: (d: Draft, draftId: string) => void }) {
  const s = useAppSettings();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  if (!s?.ai_enabled || !s.ai_available) return null;
  async function go() {
    setErr(""); setBusy(true);
    try {
      const r = await api<{ draft_id: string; draft: Draft }>("/api/ai/draft", { method: "POST", json: { session_id: sessionId } });
      onDraft(r.draft, r.draft_id);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <span className="inline-flex flex-col items-end">
      <button type="button" className="btn-accent" onClick={go} disabled={busy}>
        {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Sparkles className="size-4" aria-hidden />}
        {busy ? "Drafting…" : "Draft with AI"}
      </button>
      {err && <span role="alert" className="mt-1 max-w-[260px] text-right text-xs text-red-700">{err}</span>}
    </span>
  );
}
