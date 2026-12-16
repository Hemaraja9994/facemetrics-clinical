"use client";

import { useSyncExternalStore } from "react";
import { DICTATION_LANGUAGES, type DictationLanguage } from "@/lib/ai";

const KEY = "fm.dictation-language";
const listeners = new Set<() => void>();
let memory: DictationLanguage = "en";

function read(): DictationLanguage {
  try { const v = localStorage.getItem(KEY); return DICTATION_LANGUAGES.some((l) => l.code === v) ? (v as DictationLanguage) : memory; } catch { return memory; }
}

/** The dictation language chosen on this device (English, Hindi, Kannada or Telugu). */
export function useDictationLanguage(): [DictationLanguage, (l: DictationLanguage) => void] {
  const lang = useSyncExternalStore((cb) => { listeners.add(cb); return () => { listeners.delete(cb); }; }, read, () => "en" as DictationLanguage);
  const set = (l: DictationLanguage) => { memory = l; try { localStorage.setItem(KEY, l); } catch { /* storage unavailable */ } listeners.forEach((cb) => cb()); };
  return [lang, set];
}
