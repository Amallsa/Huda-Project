import * as SecureStore from 'expo-secure-store';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL!;
const TIMEOUT  = Number(process.env.EXPO_PUBLIC_API_TIMEOUT ?? 10000);

export const API_BASE = BASE_URL;

const KEYS = { access: 'huda_access', refresh: 'huda_refresh' };

export async function saveTokens(access: string, refresh: string) {
  await SecureStore.setItemAsync(KEYS.access, access);
  await SecureStore.setItemAsync(KEYS.refresh, refresh);
}

export async function getAccessToken() {
  return SecureStore.getItemAsync(KEYS.access);
}

export async function clearTokens() {
  await SecureStore.deleteItemAsync(KEYS.access);
  await SecureStore.deleteItemAsync(KEYS.refresh);
}

async function refreshAccessToken(): Promise<string | null> {
  const refresh = await SecureStore.getItemAsync(KEYS.refresh);
  if (!refresh) return null;
  try {
    const res = await fetch(`${BASE_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refresh }),
    });
    if (!res.ok) { await clearTokens(); return null; }
    const data = await res.json();
    await saveTokens(data.access_token, data.refresh_token);
    return data.access_token;
  } catch {
    return null;
  }
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  auth = false,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT);

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };

  if (auth) {
    let token = await getAccessToken();
    if (!token) token = await refreshAccessToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }

  let res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    signal: controller.signal,
  });
  clearTimeout(timer);

  if (res.status === 401 && auth) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      headers['Authorization'] = `Bearer ${newToken}`;
      res = await fetch(`${BASE_URL}${path}`, {
        method, headers,
        body: body ? JSON.stringify(body) : undefined,
      });
    }
  }

  const json = await res.json();
  if (!res.ok) throw new ApiError(res.status, json.detail ?? 'unknown_error');
  return json;
}

export class ApiError extends Error {
  constructor(public status: number, public detail: string) {
    super(detail);
  }
}

export const api = {
  post:   <T>(path: string, body: unknown, auth = false) => request<T>('POST',   path, body, auth),
  get:    <T>(path: string, auth = false)                => request<T>('GET',    path, undefined, auth),
  put:    <T>(path: string, body: unknown, auth = false) => request<T>('PUT',    path, body, auth),
  delete: <T>(path: string, auth = false)                => request<T>('DELETE', path, undefined, auth),
};
