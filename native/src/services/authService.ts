import { api, saveTokens } from './api';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

export interface AuthTokens {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

// ─── Setup notification handler so it shows while app is open ───
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

// ─── Send a local notification with the OTP code ───
async function showOtpNotification(otp: string): Promise<void> {
  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') {
      const { status: newStatus } = await Notifications.requestPermissionsAsync();
      if (newStatus !== 'granted') return;
    }

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('otp', {
        name: 'رمز التحقق',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        sound: 'default',
      });
    }

    await Notifications.scheduleNotificationAsync({
      content: {
        title: '🔐 رمز التحقق - Huda',
        body: `رمز التحقق الخاص بك: ${otp}`,
        sound: 'default',
        ...(Platform.OS === 'android' ? { channelId: 'otp' } : {}),
      },
      trigger: null, // Show immediately
    });
  } catch (e) {
    console.log('[OTP Notification] Error:', e);
  }
}

export async function sendOtp(phone: string, name?: string): Promise<{ expires_in: number; dev_otp?: string }> {
  const body: { phone: string; name?: string } = { phone };
  if (name) body.name = name;
  const res = await api.post<any>('/auth/send-otp', body);

  // Show OTP as local notification
  if (res.dev_otp) {
    await showOtpNotification(res.dev_otp);
  }

  return res;
}

export async function verifyOtp(params: {
  phone: string;
  otp: string;
  name?: string;
  language: 'ar' | 'en';
  user_type: 'hajj' | 'umrah' | 'visitor';
  gender?: 'male' | 'female';
}): Promise<{ is_new: boolean }> {
  const res = await api.post<AuthTokens>('/auth/verify-otp', params);
  await saveTokens(res.access_token, res.refresh_token);
  const payload = JSON.parse(atob(res.access_token.split('.')[1]));
  return { is_new: payload.is_new ?? false };
}

export async function getProfile(): Promise<any> {
  const res = await api.get<any>('/users/me', true);
  return res.data;
}

export async function updateProfile(fields: Record<string, any>): Promise<any> {
  const res = await api.put<any>('/users/me', fields, true);
  return res.data;
}
