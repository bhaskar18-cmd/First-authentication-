import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { PushNotifications, type Token } from '@capacitor/push-notifications';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../firebase';
import type { AppUser } from '../types/app';

export type PushRegistrationStatus =
  | 'web-unsupported'
  | 'permission-denied'
  | 'registered'
  | 'error';

export async function syncUserProfileToFirestore(user: AppUser): Promise<void> {
  if (!isFirebaseConfigured || !db || user.isLocalPreview) return;

  try {
    await setDoc(
      doc(db, 'users', user.uid),
      {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName || user.email?.split('@')[0] || 'Player',
        photoURL: user.photoURL,
        platform: Capacitor.getPlatform(),
        lastLoginAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch {
    // Non-fatal: Firestore rules or offline state may defer profile sync
  }
}

export async function registerPushNotificationsForUser(
  uid: string,
  onStatusChange?: (status: PushRegistrationStatus) => void
): Promise<() => void> {
  // Safely skip on normal web browsers; only run on native Android/iOS
  if (!Capacitor.isNativePlatform()) {
    onStatusChange?.('web-unsupported');
    return () => {};
  }

  const handles: PluginListenerHandle[] = [];

  try {
    let permStatus = await PushNotifications.checkPermissions();
    if (permStatus.receive === 'prompt') {
      permStatus = await PushNotifications.requestPermissions();
    }

    if (permStatus.receive !== 'granted') {
      onStatusChange?.('permission-denied');
      return () => {};
    }

    const regHandle = await PushNotifications.addListener(
      'registration',
      async (token: Token) => {
        if (isFirebaseConfigured && db && token.value) {
          try {
            await setDoc(
              doc(db, 'users', uid),
              {
                token: token.value,
                fcmUpdatedAt: serverTimestamp(),
                platform: Capacitor.getPlatform(),
              },
              { merge: true }
            );
            onStatusChange?.('registered');
          } catch {
            onStatusChange?.('error');
          }
        }
      }
    );
    handles.push(regHandle);

    const errHandle = await PushNotifications.addListener('registrationError', () => {
      onStatusChange?.('error');
    });
    handles.push(errHandle);

    const receivedHandle = await PushNotifications.addListener(
      'pushNotificationReceived',
      () => {
        // Foreground notification received cleanly without crashing
      }
    );
    handles.push(receivedHandle);

    await PushNotifications.register();
  } catch {
    onStatusChange?.('error');
  }

  return () => {
    handles.forEach((handle) => {
      handle.remove().catch(() => {});
    });
  };
}
