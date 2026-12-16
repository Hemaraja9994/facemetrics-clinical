"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Mic, Square } from "lucide-react";
import { DICTATION_LANGUAGES } from "@/lib/ai";
import { useAppSettings } from "@/lib/client/settings";
import { useDictationLanguage } from "@/lib/client/dictation";

const MAX_SECONDS = 180;

/** Small language choice for dictation, shared by every dictate button on this device. */
export function DictationLanguagePicker() {
  const s = useAppSettings();
  const [lang, setLang] = useDictationLanguage();
  if (!s?.ai_enabled || !s.ai_available) return null;
  return (
    <label className="inline-flex items-center gap-1.5 text-xs text-muted">
      Dictation language
      <select className="input w-auto py-1 text-xs" value={lang} onChange={(e) => setLang(e.target.value as typeof lang)}>
        {DICTATION_LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
      </select>
    </label>
  );
}

/**
 * Records speech and turns it into text with the clinic's own speech service.
 * The text is added to the box for the clinician to check and edit; nothing is saved until they save.
 */
export default function DictateButton({ label, onText }: { label: string; onText: (text: string) => void }) {
  const s = useAppSettings();
  const [lang] = useDictationLanguage();
  const [state, setState] = useState<"idle" | "recording" | "working">("idle");
  const [secs, setSecs] = useState(0);
  const [err, setErr] = useState("");
  const rec = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => { if (timer.current) clearInterval(timer.current); rec.current?.stream.getTracks().forEach((t) => t.stop()); }, []);

  if (!s?.ai_enabled || !s.ai_available || typeof window === "undefined" || !("MediaRecorder" in window)) return null;

  async function start() {
    setErr("");
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch { setErr("Microphone not allowed. Check the browser's site settings."); return; }
    const type = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"].find((t) => MediaRecorder.isTypeSupported(t));
    const mr = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    const chunks: Blob[] = [];
    mr.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    mr.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      if (timer.current) clearInterval(timer.current);
      const blob = new Blob(chunks, { type: mr.mimeType || "audio/webm" });
      if (blob.size < 1200) { setState("idle"); setErr("Nothing was heard. Please try again."); return; }
      setState("working");
      try {
        const fd = new FormData();
        fd.append("audio", new File([blob], `dictation.${blob.type.includes("mp4") ? "m4a" : blob.type.includes("ogg") ? "ogg" : "webm"}`, { type: blob.type }));
        fd.append("language", lang);
        const res = await fetch("/api/ai/transcribe", { method: "POST", body: fd, credentials: "same-origin" });
        const data = (await res.json().catch(() => ({}))) as { text?: string; error?: string };
        if (!res.ok) throw new Error(data.error || "Dictation failed");
        if (data.text) onText(data.text); else setErr("No words were recognised. Please try again.");
      } catch (e) { setErr((e as Error).message); } finally { setState("idle"); }
    };
    rec.current = mr;
    mr.start();
    setSecs(0); setState("recording");
    timer.current = setInterval(() => setSecs((x) => { if (x + 1 >= MAX_SECONDS && mr.state === "recording") mr.stop(); return x + 1; }), 1000);
  }
  function stop() { if (rec.current?.state === "recording") rec.current.stop(); }

  const mmss = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
  return (
    <span className="inline-flex flex-col items-end">
      {state === "recording" ? (
        <button type="button" className="dictate-btn is-recording" onClick={stop} aria-label={`Stop dictating ${label}`}>
          <Square className="size-3.5" aria-hidden /> Stop {mmss}
        </button>
      ) : state === "working" ? (
        <span className="dictate-btn" role="status"><Loader2 className="size-3.5 animate-spin" aria-hidden /> Writing…</span>
      ) : (
        <button type="button" className="dictate-btn" onClick={start} aria-label={`Dictate ${label}`} title={`Dictate in ${DICTATION_LANGUAGES.find((l) => l.code === lang)?.label}`}>
          <Mic className="size-3.5" aria-hidden /> Dictate
        </button>
      )}
      {err && <span role="alert" className="mt-0.5 max-w-[240px] text-right text-[11px] text-red-700">{err}</span>}
    </span>
  );
}
