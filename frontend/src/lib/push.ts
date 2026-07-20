import { apiRequest } from "./api";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return null;
  }

  try {
    const registration = await navigator.serviceWorker.register("/sw.js", {
      scope: "/",
    });
    return registration;
  } catch (err) {
    console.error("Service Worker registration failed:", err);
    return null;
  }
}

export async function checkPushSubscriptionState(): Promise<{
  supported: boolean;
  permission: NotificationPermission | "unsupported";
  subscribed: boolean;
}> {
  if (typeof window === "undefined" || !("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
    return { supported: false, permission: "unsupported", subscribed: false };
  }

  const permission = Notification.permission;
  const reg = await navigator.serviceWorker.getRegistration("/sw.js");
  const sub = reg ? await reg.pushManager.getSubscription() : null;

  return {
    supported: true,
    permission,
    subscribed: !!sub,
  };
}

export async function subscribeToPushNotifications(): Promise<boolean> {
  if (typeof window === "undefined" || !("Notification" in window) || !("PushManager" in window)) {
    return false;
  }

  try {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      return false;
    }

    const registration = await registerServiceWorker();
    if (!registration) return false;

    // Fetch VAPID Public Key from backend
    const { public_key: vapidPublicKey } = await apiRequest<{ public_key: string }>("/notifications/vapid-public-key");
    if (!vapidPublicKey) {
      console.error("VAPID public key missing from server");
      return false;
    }

    const applicationServerKey = urlBase64ToUint8Array(vapidPublicKey);
    let subscription = await registration.pushManager.getSubscription();

    // Re-subscribe if subscription exists to align with current server VAPID key
    if (subscription) {
      try {
        await subscription.unsubscribe();
      } catch (e) {
        // Ignore unsubscribe error
      }
      subscription = null;
    }

    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: applicationServerKey as BufferSource,
    });

    const subscriptionJson = subscription.toJSON();
    if (!subscriptionJson.endpoint || !subscriptionJson.keys) {
      throw new Error("Invalid subscription object");
    }

    // Send subscription object to backend database
    await apiRequest("/notifications/subscribe", "POST", {
      endpoint: subscriptionJson.endpoint,
      keys: {
        p256dh: subscriptionJson.keys.p256dh,
        auth: subscriptionJson.keys.auth,
      },
    });

    return true;
  } catch (err) {
    console.error("Error subscribing to push notifications:", err);
    return false;
  }
}

export async function unsubscribeFromPushNotifications(): Promise<boolean> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return false;

  try {
    const reg = await navigator.serviceWorker.getRegistration("/sw.js");
    if (!reg) return false;

    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      const endpoint = sub.endpoint;
      await sub.unsubscribe();
      await apiRequest("/notifications/unsubscribe", "POST", { endpoint }).catch(() => {});
    }
    return true;
  } catch (err) {
    console.error("Error unsubscribing from push notifications:", err);
    return false;
  }
}

export function initOfflineQueueSyncListener() {
  if (typeof window === "undefined") return;

  const syncQueue = async () => {
    try {
      if (navigator.onLine) {
        await apiRequest("/notifications/push/sync", "POST").catch(() => {});
      }
    } catch (err) {
      // Ignore network sync failures
    }
  };

  window.addEventListener("online", syncQueue);
  if (navigator.onLine) {
    syncQueue();
  }
}

export async function triggerTestSystemNotification(): Promise<boolean> {
  if (typeof window === "undefined" || !("Notification" in window)) return false;

  try {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") return false;

    const reg = await registerServiceWorker();
    if (reg) {
      await reg.showNotification("ChatCRM Mobile Alert", {
        body: "System mobile bar notification is working perfectly!",
        icon: "/icon.png",
        badge: "/icon.png",
        tag: "test_notification",
        vibrate: [200, 100, 200],
      } as any);
      return true;
    }
  } catch (err) {
    console.error("Test notification failed:", err);
  }
  return false;
}

