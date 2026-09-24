import { useCallback, useSyncExternalStore } from "react";
import { INSTALL_PROMPT_HIDDEN_KEY } from "./constants";

export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/**
 * iPadOS 13+ reports a desktop Mac user agent, so the UA string alone misses it.
 * A Mac with touch points is an iPad; a real Mac reports 0.
 */
export function isIosDevice(ua: string, maxTouchPoints: number): boolean {
  if (/iPhone|iPad|iPod/.test(ua)) return true;
  return /Macintosh/.test(ua) && maxTouchPoints > 1;
}

/** True when the page is running as an installed app rather than a browser tab. */
export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  if (window.matchMedia("(display-mode: standalone)").matches) return true;
  // iOS Safari predates display-mode and uses its own flag.
  return (window.navigator as { standalone?: boolean }).standalone === true;
}

// `beforeinstallprompt` fires once, early, and only Chromium replays nothing after
// it. Capturing at module scope rather than in an effect means the event can't land
// before React has mounted the button that needs it.
let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    emit();
  });
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}

function getSnapshot() {
  return deferred;
}

function getServerSnapshot(): BeforeInstallPromptEvent | null {
  return null;
}

/** Whether the load-time install popup should be shown. Absent key means yes. */
export function installPromptEnabled(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(INSTALL_PROMPT_HIDDEN_KEY) !== "1";
}

/**
 * Records the preference. Off writes the flag; on removes it, so the stored state matches
 * what a browser that has never seen the popup looks like.
 */
export function setInstallPromptEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  if (enabled) localStorage.removeItem(INSTALL_PROMPT_HIDDEN_KEY);
  else localStorage.setItem(INSTALL_PROMPT_HIDDEN_KEY, "1");
}

export function useInstallPrompt() {
  const prompt = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const install = useCallback(async () => {
    if (!deferred) return;
    const e = deferred;
    // Chrome won't hand out the same event twice, so drop it either way.
    deferred = null;
    emit();
    await e.prompt();
    await e.userChoice;
  }, []);

  const standalone = isStandalone();
  const ios =
    typeof navigator !== "undefined" &&
    isIosDevice(navigator.userAgent, navigator.maxTouchPoints);

  return {
    canInstall: prompt !== null && !standalone,
    // iOS has no programmatic install; the button explains the manual route instead.
    needsIosInstructions: ios && !standalone && prompt === null,
    install,
  };
}
