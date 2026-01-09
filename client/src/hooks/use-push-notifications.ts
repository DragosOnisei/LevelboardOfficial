import { useState, useEffect, useCallback } from 'react';
import { apiRequest } from '@/lib/queryClient';

type PushPermissionState = 'prompt' | 'granted' | 'denied' | 'unsupported';

interface UsePushNotificationsReturn {
  permission: PushPermissionState;
  isSubscribed: boolean;
  isLoading: boolean;
  subscribe: () => Promise<boolean>;
  unsubscribe: () => Promise<void>;
  requestPermission: () => Promise<boolean>;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function usePushNotifications(): UsePushNotificationsReturn {
  const [permission, setPermission] = useState<PushPermissionState>('prompt');
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null);

  useEffect(() => {
    async function init() {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        setPermission('unsupported');
        setIsLoading(false);
        return;
      }

      setPermission(Notification.permission as PushPermissionState);

      try {
        const reg = await navigator.serviceWorker.register('/sw.js');
        setRegistration(reg);

        const subscription = await reg.pushManager.getSubscription();
        setIsSubscribed(!!subscription);
      } catch (err) {
        console.error('[Push] Service worker registration failed:', err);
      }

      setIsLoading(false);
    }

    init();
  }, []);

  const requestPermission = useCallback(async (): Promise<boolean> => {
    if (!('Notification' in window)) {
      return false;
    }

    const result = await Notification.requestPermission();
    setPermission(result as PushPermissionState);
    return result === 'granted';
  }, []);

  const subscribe = useCallback(async (): Promise<boolean> => {
    if (!registration) {
      console.error('[Push] No service worker registration');
      return false;
    }

    if (Notification.permission !== 'granted') {
      const granted = await requestPermission();
      if (!granted) {
        return false;
      }
    }

    try {
      const response = await fetch('/api/notifications/push/public-key');
      if (!response.ok) {
        console.error('[Push] Failed to get public key');
        return false;
      }

      const { enabled, publicKey } = await response.json();
      
      if (!enabled || !publicKey) {
        console.warn('[Push] Push notifications not configured on server');
        return false;
      }

      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey)
      });

      const subscribeResponse = await apiRequest('POST', '/api/notifications/push/subscribe', { subscription: subscription.toJSON() });
      
      if (!subscribeResponse.ok) {
        console.error('[Push] Failed to save subscription to server');
        await subscription.unsubscribe();
        return false;
      }

      setIsSubscribed(true);
      return true;
    } catch (err) {
      console.error('[Push] Subscription failed:', err);
      return false;
    }
  }, [registration, requestPermission]);

  const unsubscribe = useCallback(async (): Promise<void> => {
    if (!registration) {
      return;
    }

    try {
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        await subscription.unsubscribe();

        await apiRequest('POST', '/api/notifications/push/unsubscribe', { endpoint: subscription.endpoint });
      }

      setIsSubscribed(false);
    } catch (err) {
      console.error('[Push] Unsubscribe failed:', err);
    }
  }, [registration]);

  return {
    permission,
    isSubscribed,
    isLoading,
    subscribe,
    unsubscribe,
    requestPermission
  };
}
