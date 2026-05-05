/**
 * خدمة التنقل من Google Colab
 * ===========================
 * تتواصل مع Backend API لحساب المسارات باستخدام خوارزمية A* المحسنة
 * مع خطوات تنقل مفصلة بالعربية.
 */

import { RouteStep, RouteResult } from './routing';

// Types
export interface ColabRouteRequest {
  from_lat: number;
  from_lng: number;
  poi_type?: string;
  name_contains?: string;
  user_level?: string;
  max_start_snap_m?: number;
  max_target_snap_m?: number;
  avoid_stairs?: boolean;
  // For routing to arbitrary coordinates (no POI needed)
  target_lat?: number;
  target_lng?: number;
  target_name?: string;
  target_level?: string;
}

export interface ColabRouteStep {
  instruction: string;
  instruction_en: string;
  distance_m: number;
  duration_s: number;
  floor: number;
  floor_change: number;
  step_type: 'start' | 'walk' | 'turn' | 'stairs' | 'elevator' | 'poi' | 'arrive';
  icon: string;
  lat: number;
  lng: number;
  nearby_poi?: string;
}

export interface ColabTarget {
  osm_type: string;
  osm_id: number;
  type: string;
  name: string;
  name_ar: string;
  name_en: string;
  lat: number;
  lng: number;
  level: string;
}

export interface ColabRouteResponse {
  found: boolean;
  target?: ColabTarget;
  distance_m: number;
  start_snap_m: number;
  target_snap_m: number;
  path_points: number;
  path: string[];
  steps: ColabRouteStep[];
  coords: Array<{ lat: number; lng: number; level: string }>;
  total_time_min: number;
  error?: string;
}

export interface POIType {
  type: string;
  name_ar: string;
  name_en: string;
  count: number;
}

export interface NearestPOIRequest {
  lat: number;
  lng: number;
  poi_type: 'toilet' | 'stairs' | 'elevator' | 'escalator' | 'emergency' | 'security' | 'wudu' | 'zamzam' | string;
  gender?: 'male' | 'female';
  level?: string;
  max_distance_m?: number;
}

export interface NearestPOIResponse {
  found: boolean;
  distance_m: number;
  poi: {
    id: string;
    node_id: number;
    type: string;
    name: string;
    name_ar: string;
    name_en: string;
    lat: number;
    lng: number;
    level: string;
    icon: string;
    color: string;
  };
}

// API Configuration
const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8000';

// Helper to build API URL (handles cases where base URL already has /api/v1)
function buildApiUrl(path: string): string {
  const base = API_BASE_URL.replace(/\/$/, '');
  // If base already ends with /api/v1, strip /api/v1 from path to avoid duplication
  if (base.endsWith('/api/v1')) {
    const cleanPath = path.startsWith('/api/v1') ? path.replace('/api/v1', '') : path;
    return `${base}${cleanPath}`;
  }
  return `${base}${path}`;
}

/**
 * حساب مسار إلى POI باستخدام خوارزمية Colab
 */
export async function calculateColabRoute(
  request: ColabRouteRequest
): Promise<ColabRouteResponse> {
  try {
    const response = await fetch(buildApiUrl('/api/v1/routing/route'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(error || `HTTP error! status: ${response.status}`);
    }

    const result: ColabRouteResponse = await response.json();
    console.log('ColabRoute API response:', { found: result.found, coordsCount: result.coords?.length, firstCoord: result.coords?.[0], stepsCount: result.steps?.length });
    return result;
  } catch (error) {
    console.error('Colab routing error:', error);
    return {
      found: false,
      distance_m: 0,
      start_snap_m: 0,
      target_snap_m: 0,
      path_points: 0,
      path: [],
      steps: [],
      coords: [],
      total_time_min: 0,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * الحصول على أنواع POIs المتاحة
 */
export async function getPOITypes(): Promise<POIType[]> {
  try {
    const response = await fetch(buildApiUrl('/api/v1/routing/pois/types'));

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const result = await response.json();
    return result.data || [];
  } catch (error) {
    console.error('Failed to fetch POI types:', error);
    return [];
  }
}

/**
 * الحصول على جميع POIs من ملف JSON (03_clean_pois.json)
 */
export async function getAllPOIs(): Promise<any[]> {
  try {
    const response = await fetch(buildApiUrl('/api/v1/routing/pois'));

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const result = await response.json();
    console.log('[getAllPOIs] Fetched', result.data?.length, 'POIs from JSON file');
    return result.data || [];
  } catch (error) {
    console.error('Failed to fetch POIs from JSON:', error);
    return [];
  }
}

/**
 * البحث عن أقرب POI بنوع معين (للخدمات السريعة مثل دورة مياه، مصعد، إلخ)
 * يدعم تحديد الجنس للخدمات مثل دورات المياه
 */
export async function getNearestPOI(
  request: NearestPOIRequest
): Promise<NearestPOIResponse | null> {
  try {
    const params = new URLSearchParams({
      lat: request.lat.toString(),
      lng: request.lng.toString(),
      poi_type: request.poi_type,
    });

    if (request.gender) {
      params.append('gender', request.gender);
    }
    if (request.level !== undefined) {
      params.append('level', request.level);
    }
    if (request.max_distance_m !== undefined) {
      params.append('max_distance_m', request.max_distance_m.toString());
    }

    const url = buildApiUrl(`/api/v1/routing/pois/nearest?${params.toString()}`);
    console.log('[getNearestPOI] Fetching:', url);

    const response = await fetch(url);

    if (!response.ok) {
      if (response.status === 404) {
        console.log('[getNearestPOI] No POI found nearby');
        return null;
      }
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const result = await response.json();
    console.log('[getNearestPOI] Found:', result.poi?.name, `(${result.distance_m}m)`);
    return result;
  } catch (error) {
    console.error('Failed to fetch nearest POI:', error);
    return null;
  }
}

/**
 * تحويل خطوات Colab إلى تنسيق RouteStep المستخدم في التطبيق
 */
export function convertColabSteps(steps: ColabRouteStep[]): RouteStep[] {
  return steps.map((step) => ({
    instruction: step.instruction,
    distance_m: step.distance_m,
    time_s: step.duration_s,
    floor: step.floor,
    floor_change: step.floor_change,
    step_type: mapStepType(step.step_type),
    icon: step.icon,
    lat: step.lat,
    lng: step.lng,
  }));
}

/**
 * تحويل نوع الخطوة من Colab إلى تنسيق التطبيق
 */
function mapStepType(stepType: string): RouteStep['step_type'] {
  const mapping: Record<string, RouteStep['step_type']> = {
    start: 'straight',
    walk: 'straight',
    turn: 'turn',
    stairs: 'stairs',
    elevator: 'elevator',
    escalator: 'escalator',
    poi: 'arrive',
    arrive: 'arrive',
  };
  return mapping[stepType] || 'straight';
}

/**
 * الحصول على أيقونة مناسبة لنوع POI
 */
export function getPOIIcon(poiType: string): string {
  const icons: Record<string, string> = {
    gate: 'door-front',
    black_stone: 'diamond',
    yamani_corner: 'corner',
    zamzam: 'water-drop',
    wudu: 'water',
    toilet: 'wc',
    elevator: 'elevator',
    stairs: 'stairs',
    escalator: 'escalator',
    maqam_ibrahim: 'mosque',
    kaaba: 'mosque',
    kaaba_door: 'door',
    safa: 'mountain',
    marwa: 'mountain',
    masaa: 'directions-run',
    mataf: 'mosque',
    security: 'security',
    emergency: 'medical-services',
    wheelchair_service: 'accessible',
    lost_found: 'search',
    guidepost: 'signpost',
    golf_cart: 'golf-cart',
    prayer_area: 'prayer',
  };
  return icons[poiType] || 'place';
}

/**
 * الحصول على اسم POI بالعربية
 */
export function getPOINameAr(poiType: string): string {
  const names: Record<string, string> = {
    gate: 'بوابة',
    black_stone: 'الحجر الأسود',
    yamani_corner: 'الركن اليماني',
    zamzam: 'زمزم',
    wudu: 'وضوء',
    toilet: 'دورات مياه',
    elevator: 'مصعد',
    stairs: 'درج',
    escalator: 'سلم كهربائي',
    maqam_ibrahim: 'مقام إبراهيم',
    kaaba: 'الكعبة',
    kaaba_door: 'باب الكعبة',
    safa: 'الصفا',
    marwa: 'المروة',
    masaa: 'المسعى',
    mataf: 'المطاف',
    security: 'أمن',
    emergency: 'طوارئ',
    wheelchair_service: 'خدمة كراسي متحركة',
    lost_found: 'مفقودات',
    guidepost: 'دليل',
    golf_cart: 'عربة جولف',
    prayer_area: 'مصلى',
  };
  return names[poiType] || poiType;
}

/**
 * تحويل مسار Colab إلى تنسيق GeoJSON للخريطة
 */
export function coordsToMapPoints(
  coords: Array<{ lat: number; lng: number }>
): Array<{ latitude: number; longitude: number }> {
  return coords.map((c) => ({
    latitude: c.lat,
    longitude: c.lng,
  }));
}

/**
 * تنسيق المسافة بالمتر أو الكيلومتر
 */
export function formatDistance(meters: number): string {
  if (meters < 1000) {
    return `${Math.round(meters)} م`;
  }
  return `${(meters / 1000).toFixed(1)} كم`;
}

/**
 * الحصول على أيقونة مناسبة لكل نوع خطوة
 */
export function getStepIcon(stepType: string): string {
  const icons: Record<string, string> = {
    start: 'navigation',
    walk: 'arrow-forward',
    straight: 'arrow-forward',
    turn: 'corner-right',
    turn_left: 'corner-left',
    turn_right: 'corner-right',
    stairs: 'stairs',
    elevator: 'elevator',
    escalator: 'escalator',
    poi: 'place',
    arrive: 'flag',
    gate: 'door-front',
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

/**
 * تنسيق الوقت بالدقائق
 */
export function formatTime(minutes: number): string {
  if (minutes < 1) {
    return 'أقل من دقيقة';
  }
  if (minutes < 60) {
    return `${Math.round(minutes)} دقيقة`;
  }
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = Math.round(minutes % 60);
  return `${hours} ساعة ${remainingMinutes} دقيقة`;
}
