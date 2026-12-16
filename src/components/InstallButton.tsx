"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Download, Share, SquarePlus, X } from "lucide-react";
import { FaceMetricsMark } from "@/components/graphics";
import { detectPlatform, getInstallState, getServerInstallState, promptInstall, subscribeInstall, type Platform } from "@/lib/client/install";

/**
 * "Install app" button. One tap installs on Android and on Windows / Mac in Chrome or Edge.
 * On iPhone and iPad, and in browsers without a prompt, it opens a short how-to instead.
 * Hidden when FaceMetrics is already running as an installed app.
 */
export default function InstallButton({ variant = "bar" }: { variant?: "bar" | "link" }) {
  const state = useSyncExternalStore(subscribeInstall, getInstallState, getServerInstallState);
  const [platform, setPlatform] = useState<Platform>("desktop");
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the device once, after hydration
    setPlatform(detectPlatform(navigator.userAgent, navigator.platform, navigator.maxTouchPoints));
  }, []);

  if (state.installed) return null;

  const onClick = async () => {
    if (state.canPrompt) {
      const accepted = await promptInstall();
      if (accepted) return;
    }
    dialogRef.current?.showModal();
  };

  return (
    <>
      {variant === "bar" ? (
        <button type="button" className="install-action" onClick={onClick} aria-label="Install the FaceMetrics app" title="Install the FaceMetrics app on this device">
          <Download className="size-4" aria-hidden /><span className="hidden lg:inline">Install app</span>
        </button>
      ) : (
        <button type="button" className="inline-flex items-center gap-1.5 font-semibold text-brand underline" onClick={onClick}>
          <Download className="size-3.5" aria-hidden />Install the app on this device
        </button>
      )}

      <dialog ref={dialogRef} className="install-dialog" aria-labelledby="install-title" onClick={(e) => { if (e.target === dialogRef.current) dialogRef.current?.close(); }}>
        <div className="flex items-start gap-3">
          <FaceMetricsMark size={44} />
          <div className="min-w-0 flex-1">
            <h2 id="install-title" className="text-lg font-bold leading-tight text-ink">Install FaceMetrics</h2>
            <p className="text-sm text-muted">{platform === "ios" ? "iPhone and iPad" : platform === "android" ? "Android phone or tablet" : "Windows, Mac or Chromebook"}</p>
          </div>
          <button type="button" className="rounded-full p-1.5 text-muted hover:bg-[#f4f0ff]" onClick={() => dialogRef.current?.close()} aria-label="Close">
            <X className="size-5" aria-hidden />
          </button>
        </div>

        {platform === "ios" && (
          <ol className="install-steps">
            <li>Open FaceMetrics in <b>Safari</b>, or in Chrome or Edge on iOS 16.4 or later.</li>
            <li>Tap the <b>Share</b> button <Share className="inline size-4 align-[-3px] text-brand" aria-hidden />, at the bottom of the screen on iPhone or at the top on iPad.</li>
            <li>Scroll down and tap <b>Add to Home Screen</b> <SquarePlus className="inline size-4 align-[-3px] text-brand" aria-hidden />.</li>
            <li>Tap <b>Add</b>. FaceMetrics then opens full screen from its own icon.</li>
          </ol>
        )}
        {platform === "android" && (
          <ol className="install-steps">
            <li>Open the browser menu <b>⋮</b> at the top right in Chrome, or at the bottom in Samsung Internet.</li>
            <li>Tap <b>Install app</b> or <b>Add to Home screen</b>.</li>
            <li>Tap <b>Install</b>. FaceMetrics then opens from its own icon.</li>
          </ol>
        )}
        {platform === "desktop" && (
          <ol className="install-steps">
            <li><b>Chrome</b>: click the install icon at the right end of the address bar, or open the menu <b>⋮</b> and choose <b>Cast, save and share › Install page as app</b>.</li>
            <li><b>Microsoft Edge</b>: open the menu <b>…</b> and choose <b>Apps › Install this site as an app</b>.</li>
            <li><b>Safari on Mac</b>: choose <b>File › Add to Dock</b>.</li>
            <li>On Windows you can then pin FaceMetrics to the Start menu or taskbar. Firefox can&apos;t install apps, so use Chrome or Edge.</li>
          </ol>
        )}

        <p className="mt-4 rounded-2xl bg-[#f6f3ff] p-3 text-xs text-ink/80">
          The installed app is the same FaceMetrics, with the same sign-in. It needs the internet, and patient records and photographs stay on the secure server, never stored offline on the device.
        </p>
        <div className="mt-4 flex justify-end">
          <button type="button" className="btn-primary" onClick={() => dialogRef.current?.close()}>Done</button>
        </div>
      </dialog>
    </>
  );
}
