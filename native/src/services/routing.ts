/**
 * خدمة الملاحة الداخلية - Routing Service
 * ======================================
 * التواصل مع Backend API لحساب المسارات بدقة عالية
 */

// API URL from environment

// Types
export interface RouteStep {
  instruction: string;
  distance_m: number;
  time_s: number;
  floor: number;
  floor_change: number;
  step_type: 'straight' | 'turn' | 'stairs' | 'elevator' | 'escalator' | 'gate' | 'arrive';
  icon: string;
  lat: number;
  lng: number;
}

export interface RouteResult {
  found: boolean;
  nodes: string[];
  coords: [number, number][];  // [lng, lat] للخريطة
  steps: RouteStep[];
  total_dist_m: number;
  total_time_s: number;
  floor_changes: number;
  accessible: boolean;
  error?: string;
}

export interface RouteRequest {
  from_lat: number;
  from_lng: number;
  from_floor: number;
  to_node_id: string;
  accessible?: boolean;
}

// API Configuration
const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8000';

/**
 * حساب مسار من إحداثيات المستخدم إلى وجهة
 */
export async function calculateRoute(request: RouteRequest): Promise<RouteResult> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/v1/routing/route`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const result: RouteResult = await response.json();
    return result;
  } catch (error) {
    console.error('Routing error:', error);
    return {
      found: false,
      nodes: [],
      coords: [],
      steps: [],
      total_dist_m: 0,
      total_time_s: 0,
      floor_changes: 0,
      accessible: request.accessible || false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * تحويل إحداثيات المسار إلى تنسيق GeoJSON للخريطة
 * [lng, lat] → {latitude, longitude}
 */
export function coordsToMapPoints(coords: [number, number][]): { latitude: number; longitude: number }[] {
  return coords.map(([lng, lat]) => ({
    latitude: lat,
    longitude: lng,
  }));
}

/**
 * تنسيق المسافة بالمتر أو الكيلو متر
 */
export function formatDistance(meters: number): string {
  if (meters < 1000) {
    return `${Math.round(meters)} م`;
  }
  return `${(meters / 1000).toFixed(1)} كم`;
}

/**
 * تنسيق الوقت بالثواني أو الدقائق
 */
export function formatTime(seconds: number): string {
  if (seconds < 60) {
    return `${Math.round(seconds)} ث`;
  }
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) {
    return `${minutes} د`;
  }
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${hours}س ${remainingMinutes}د`;
}

/**
 * الحصول على أيقونة مناسبة لكل نوع خطوة
 */
export function getStepIcon(stepType: string): string {
  const icons: Record<string, string> = {
    straight: 'arrow-forward',
    turn: 'corner-right',
    stairs: 'stairs',
    elevator: 'elevator',
    escalator: 'escalator',
    gate: 'door-front',
    arrive: 'flag',
  };
  return icons[stepType] || 'arrow-forward';
}

/**
 * تدرج ألوان المسار حسب المسافة
 */
export function getRouteGradient(distancePercent: number): string {
  if (distancePercent < 0.25) return '#10B981'; // أخضر - بداية
  if (distancePercent < 0.5) return '#3B82F6';  // أزرق - ربع
  if (distancePercent < 0.75) return '#F59E0B';  // برتقالي - نصف
  return '#EF4444'; // أحمر - قرب الوصول
}
