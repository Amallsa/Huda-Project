/**
 * Push Notifications Service
 * ===========================
 * Registers device for push notifications and saves token to backend
 */
import { Platform } from 'react-native';
import { api } from './api';

let Notifications: any = null;
let Device: any = null;

async function loadModules() {
  try {
    Notifications = await import('expo-notifications');
    Device = await import('expo-notifications');
  } catch {
    console.log('expo-notifications not available');
  }
}

export async function registerForPushNotifications(): Promise<string | null> {
  await loadModules();
  if (!Notifications) return null;

  try {
    // Check permissions
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      console.log('Push notification permission not granted');
      return null;
    }

    // Get Expo push token
    const tokenData = await Notifications.getExpoPushTokenAsync({
      projectId: undefined, // Uses project from app.json
    });
    const token = tokenData.data;
    console.log('[Push] Token:', token);

    // Save to backend
    try {
      await api.put('/users/me', {
        push_token: token,
      }, true);
      console.log('[Push] Token saved to backend');
    } catch (e) {
      console.log('[Push] Failed to save token:', e);
    }

    // Configure notification behavior
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });

    // Android notification channel
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('alerts', {
        name: 'Group Alerts',
        importance: Notifications.AndroidImportance?.MAX ?? 5,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#1B5E3B',
        sound: 'default',
      });
    }

    return token;
  } catch (e) {
    console.log('[Push] Registration error:', e);
    return null;
  }
}
