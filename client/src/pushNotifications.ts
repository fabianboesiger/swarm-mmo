import { safeLocal } from "./storage";
const TOKEN_KEY = "spacetimedb_token";
const PUSH_ENABLED_KEY = "push_notifications_enabled";

export function isPushSupported(): boolean {
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

export function isPushEnabled(): boolean {
  return safeLocal.getItem(PUSH_ENABLED_KEY) === "true";
}

export async function subscribeToPush(): Promise<boolean> {
  if (!isPushSupported()) return false;

  const permission = await Notification.requestPermission();
  if (permission !== "granted") return false;

  try {
    const res = await fetch("/api/push/vapid-public-key");
    if (!res.ok) return false;
    const { key } = await res.json();
    if (!key) return false;

    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(key),
    });

    const token = safeLocal.getItem(TOKEN_KEY);
    if (!token) return false;

    const subRes = await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, subscription: subscription.toJSON() }),
    });

    if (!subRes.ok) return false;

    safeLocal.setItem(PUSH_ENABLED_KEY, "true");
    return true;
  } catch (err) {
    console.error("Push subscription failed:", err);
    return false;
  }
}

export async function unsubscribeFromPush(): Promise<void> {
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      const token = safeLocal.getItem(TOKEN_KEY);
      if (token) {
        await fetch("/api/push/unsubscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token, endpoint: subscription.endpoint }),
        }).catch(() => {});
      }
      await subscription.unsubscribe();
    }
  } catch (err) {
    console.error("Push unsubscribe failed:", err);
  }
  safeLocal.setItem(PUSH_ENABLED_KEY, "false");
}

export async function initPushIfEnabled(): Promise<void> {
  if (!isPushSupported() || !isPushEnabled()) return;

  // Re-subscribe silently if permission is still granted
  if (Notification.permission === "granted") {
    const registration = await navigator.serviceWorker.ready;
    const existing = await registration.pushManager.getSubscription();
    if (existing) {
      // Re-register with server in case it lost the subscription
      const token = safeLocal.getItem(TOKEN_KEY);
      if (token) {
        fetch("/api/push/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token, subscription: existing.toJSON() }),
        }).catch(() => {});
      }
    } else {
      // Subscription expired, re-subscribe
      await subscribeToPush();
    }
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}
