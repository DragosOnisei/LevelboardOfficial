import webPush from 'web-push';
import { storage } from './storage';
import type { InsertNotification } from '@shared/schema';

const vapidPublicKey = process.env.VAPID_PUBLIC_KEY;
const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;

let webPushConfigured = false;

if (vapidPublicKey && vapidPrivateKey) {
  webPush.setVapidDetails(
    'mailto:support@levelboard.app',
    vapidPublicKey,
    vapidPrivateKey
  );
  webPushConfigured = true;
  console.log('[PushService] Web push configured successfully');
} else {
  console.warn('[PushService] VAPID keys not configured - push notifications disabled');
}

export async function sendPushNotification(userId: string, notification: InsertNotification): Promise<void> {
  if (!webPushConfigured) {
    return;
  }

  try {
    const subscriptions = await storage.getPushSubscriptions(userId);
    
    if (subscriptions.length === 0) {
      return;
    }

    const payload = JSON.stringify({
      title: notification.title || 'Levelboard',
      body: notification.message || 'You have a new notification',
      icon: '/favicon.ico',
      badge: '/favicon.ico',
      tag: notification.type || 'general',
      data: {
        link: notification.link || '/',
        type: notification.type || 'general',
        ...((notification.data && typeof notification.data === 'object') ? notification.data : {})
      }
    });

    const sendPromises = subscriptions.map(async (sub) => {
      try {
        await webPush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.p256dh,
              auth: sub.auth
            }
          },
          payload
        );
      } catch (error: any) {
        if (error.statusCode === 404 || error.statusCode === 410) {
          console.log(`[PushService] Removing invalid subscription: ${sub.endpoint.substring(0, 50)}...`);
          await storage.deletePushSubscription(sub.endpoint);
        } else {
          console.error(`[PushService] Failed to send push:`, error.message);
        }
      }
    });

    await Promise.allSettled(sendPromises);
  } catch (error) {
    console.error('[PushService] Error sending push notifications:', error);
  }
}

export function getVapidPublicKey(): string | null {
  return vapidPublicKey || null;
}

export function isPushEnabled(): boolean {
  return webPushConfigured;
}
