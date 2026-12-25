"use client";

import { useEffect, useRef, useState } from "react";
import { parseVoiceCommand, speechSupported, type VoiceCommand } from "@/lib/voice";

type Recog = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
};

function makeRecognition(): Recog | null {
  const w = window as unknown as { SpeechRecognition?: new () => Recog; webkitSpeechRecognition?: new () => Recog };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return Ctor ? new Ctor() : null;
}

/** Browser speech commands. Hidden when SpeechRecognition is missing. */
export function useVoiceCommands(onCommand: (cmd: VoiceCommand) => void, enabled: boolean) {
  const [supported] = useState(() => speechSupported());
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState("");
  const cb = useRef(onCommand);
  const recRef = useRef<Recog | null>(null);
  useEffect(() => { cb.current = onCommand; }, [onCommand]);

  useEffect(() => {
    if (!enabled || !supported) return;
    const rec = makeRecognition();
    if (!rec) return;
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = "en-IN";
    rec.onresult = (ev) => {
      const last = ev.results[ev.results.length - 1];
      const text = last?.[0]?.transcript ?? "";
      setHeard(text);
      const cmd = parseVoiceCommand(text);
      if (cmd) cb.current(cmd);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => { if (enabled) { try { rec.start(); } catch { setListening(false); } } };
    recRef.current = rec;
    try { rec.start(); queueMicrotask(() => setListening(true)); } catch { queueMicrotask(() => setListening(false)); }
    return () => { rec.onend = null; rec.stop(); recRef.current = null; queueMicrotask(() => setListening(false)); };
  }, [enabled, supported]);

  return { supported, listening, heard };
}
