import { api, saveTokens } from './api';

export interface AuthTokens {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

export async function sendOtp(phone: string, name?: string): Promise<{ expires_in: number; dev_otp?: string }> {
  const body: { phone: string; name?: string } = { phone };
  if (name) body.name = name;
  const res = await api.post<any>('/auth/send-otp', body);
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
