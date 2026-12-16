"use client";

/**
 * "Install app" support.
 * Chrome and Edge (Android, Windows, macOS, ChromeOS) offer a one-tap install through the
 * beforeinstallprompt event, which we catch as early as possible and keep until the button is pressed.
 * iPhone and iPad never fire it, so there the button shows the Share > Add to Home Screen steps instead.
 */

export type Platform = "ios" | "android" | "desktop";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export interface InstallState {
  /** The app is already running as an installed app. */
  installed: boolean;
  /** The browser can show its own install prompt right now. */
  canPrompt: boolean;
}

let deferred: InstallPromptEvent | null = null;
let justInstalled = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((cb) => cb());

function runningInstalled(): boolean {
  if (typeof window === "undefined") return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    nav.standalone === true ||
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: window-controls-overlay)").matches ||
    window.matchMedia("(display-mode: fullscreen)").matches
  );
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // keep it for our own button instead of the browser's mini bar
    deferred = e as InstallPromptEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    justInstalled = true;
    notify();
  });
}

let snapshot: InstallState = { installed: false, canPrompt: false };
const SERVER: InstallState = { installed: true, canPrompt: false }; // render nothing on the server

export function subscribeInstall(cb: () => void) {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
}

export function getInstallState(): InstallState {
  const installed = justInstalled || runningInstalled();
  const canPrompt = !!deferred;
  if (snapshot.installed !== installed || snapshot.canPrompt !== canPrompt) snapshot = { installed, canPrompt };
  return snapshot;
}

export function getServerInstallState(): InstallState {
  return SERVER;
}

/** Shows the browser's install prompt. Returns true when the user accepted it. */
export async function promptInstall(): Promise<boolean> {
  const ev = deferred;
  if (!ev) return false;
  deferred = null; // a prompt can only be used once
  notify();
  await ev.prompt();
  const { outcome } = await ev.userChoice;
  return outcome === "accepted";
}

/** Which set of manual steps to show when no one-tap prompt is available. */
export function detectPlatform(ua: string, platform = "", touchPoints = 0): Platform {
  if (/iPad|iPhone|iPod/i.test(ua) || (platform === "MacIntel" && touchPoints > 1)) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "desktop";
}
