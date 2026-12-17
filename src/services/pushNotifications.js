import { apiRequest } from './apiClient';

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isPushSupported() {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function isIosDevice() {
  if (typeof navigator === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

export function isStandalonePwa() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

export function getNotificationPermission() {
  if (!isPushSupported()) return 'unsupported';
  return Notification.permission;
}

async function getServiceWorkerRegistration() {
  if (!('serviceWorker' in navigator)) {
    throw new Error('Service Worker is not supported on this browser.');
  }
  const existing = await navigator.serviceWorker.getRegistration('/');
  if (!existing) {
    await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  }
  return navigator.serviceWorker.ready;
}

export async function getExistingPushSubscription() {
  if (!isPushSupported()) return null;
  try {
    const registration = await getServiceWorkerRegistration();
    return await registration.pushManager.getSubscription();
  } catch {
    return null;
  }
}

async function fetchVapidPublicKey() {
  try {
    const res = await apiRequest('/push/vapid-public-key');
    if (res?.publicKey) {
      return res.publicKey;
    }
  } catch {
    // Fallback to build-time env var if backend endpoint is temporarily unreachable
  }

  const fallbackKey = String(import.meta.env.VITE_VAPID_PUBLIC_KEY || '').trim();
  if (!fallbackKey) {
    throw new Error('Push notifications are not configured on the server yet.');
  }
  return fallbackKey;
}

function getDeviceLabel() {
  const ua = navigator.userAgent || '';
  if (/android/i.test(ua)) return 'Android Device';
  if (/iphone|ipad|ipod/i.test(ua)) return 'iOS Device';
  if (/windows/i.test(ua)) return 'Windows Browser';
  if (/macintosh|mac os/i.test(ua)) return 'macOS Browser';
  return 'Web Browser';
}

export async function subscribeAuditorPush(username) {
  if (!username) {
    throw new Error('You must be signed in to enable notifications.');
  }

  if (!isPushSupported()) {
    if (isIosDevice() && !isStandalonePwa()) {
      throw new Error('On iPhone/iPad, install KFC Auditor to your Home Screen first to enable app notifications.');
    }
    throw new Error('Push notifications are not supported on this browser.');
  }

  let permission = Notification.permission;
  if (permission === 'default') {
    permission = await Notification.requestPermission();
  }

  if (permission !== 'granted') {
    throw new Error('Notification permission was blocked. Please allow notifications in your browser or device settings.');
  }

  const publicKey = await fetchVapidPublicKey();
  const applicationServerKey = urlBase64ToUint8Array(publicKey);
  const registration = await getServiceWorkerRegistration();

  let subscription = await registration.pushManager.getSubscription();

  // If an existing subscription uses a different VAPID key, rotate it cleanly
  if (subscription) {
    try {
      const existingKey = subscription.options?.applicationServerKey;
      if (existingKey) {
        const existingBytes = new Uint8Array(existingKey);
        const keyChanged =
          existingBytes.length !== applicationServerKey.length ||
          existingBytes.some((b, i) => b !== applicationServerKey[i]);
        if (keyChanged) {
          await subscription.unsubscribe();
          subscription = null;
        }
      }
    } catch {
      // Keep existing subscription if comparison fails
    }
  }

  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey
    });
  }

  await apiRequest('/push/subscribe', {
    method: 'POST',
    body: JSON.stringify({
      username,
      subscription: subscription.toJSON(),
      device: getDeviceLabel()
    })
  });

  return subscription;
}

export async function syncExistingPushSubscription(username) {
  if (!username || !isPushSupported() || Notification.permission !== 'granted') {
    return false;
  }
  try {
    await subscribeAuditorPush(username);
    return true;
  } catch {
    return false;
  }
}

export async function unsubscribeAuditorPush() {
  if (!isPushSupported()) return;

  const subscription = await getExistingPushSubscription();
  if (!subscription) return;

  const endpoint = subscription.endpoint;
  try {
    await apiRequest('/push/unsubscribe', {
      method: 'POST',
      body: JSON.stringify({ endpoint })
    });
  } catch {
    // Still unsubscribe locally even if offline
  }

  await subscription.unsubscribe();
}

export async function sendTestPush(username) {
  if (!username) {
    throw new Error('No active auditor session.');
  }
  return apiRequest('/push/test', {
    method: 'POST',
    body: JSON.stringify({ username })
  });
}
