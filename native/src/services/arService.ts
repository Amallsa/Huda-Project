/**
 * Augmented Reality Service
 * ==========================
 * خدمة الواقع المعزز مع دعم جميع الاتجاهات
 */

import { Platform, Dimensions } from 'react-native';

// Types
interface ARPoint {
  id: string;
  lat: number;
  lng: number;
  name: string;
  nameAr: string;
  type: 'gate' | 'mosque' | 'entrance' | 'poi' | 'external';
  icon: string;
  color: string;
}

interface CameraOrientation {
  pitch: number; // -90 to 90 (looking up/down)
  roll: number; // -180 to 180 (tilt left/right)
  yaw: number; // 0 to 360 (compass direction)
}

interface ScreenPosition {
  x: number; // 0 to screen width
  y: number; // 0 to screen height
  isVisible: boolean;
  distance: number;
}

interface ARMarker {
  point: ARPoint;
  screenPosition: ScreenPosition;
  scale: number;
  opacity: number;
}

// State
let isARActive = false;
let deviceOrientation: CameraOrientation = { pitch: 0, roll: 0, yaw: 0 };
let userLocation: { lat: number; lng: number } | null = null;
let arPoints: ARPoint[] = [];
let markersUpdateCallback: ((markers: ARMarker[]) => void) | null = null;
let targetPoint: ARPoint | null = null;

// Constants
const MAX_VISIBLE_DISTANCE = 500; // meters
const HORIZONTAL_FOV = 60; // degrees (camera field of view)
const VERTICAL_FOV = 70; // degrees
const SCREEN_WIDTH = Dimensions.get('window').width;
const SCREEN_HEIGHT = Dimensions.get('window').height;

/**
 * Initialize AR service
 * Points should be loaded from API using fetchPois()
 */
export function initAR(points: ARPoint[] = []): void {
  arPoints = points;
  console.log('AR Service initialized with', points.length, 'points');
}

/**
 * Start AR mode
 */
export function startAR(
  onMarkersUpdate: (markers: ARMarker[]) => void
): boolean {
  if (isARActive) return true;

  markersUpdateCallback = onMarkersUpdate;
  isARActive = true;

  console.log('AR mode started');
  return true;
}

/**
 * Stop AR mode
 */
export function stopAR(): void {
  isARActive = false;
  markersUpdateCallback = null;
  console.log('AR mode stopped');
}

/**
 * Check if AR is active
 */
export function isARModeActive(): boolean {
  return isARActive;
}

/**
 * Update device orientation (from sensors)
 */
export function updateOrientation(orientation: CameraOrientation): void {
  deviceOrientation = orientation;
  if (isARActive && userLocation) {
    calculateMarkers();
  }
}

/**
 * Update user location
 */
export function updateUserLocation(lat: number, lng: number): void {
  userLocation = { lat, lng };
  if (isARActive) {
    calculateMarkers();
  }
}

/**
 * Calculate marker positions on screen
 */
function calculateMarkers(): ARMarker[] {
  if (!userLocation || !markersUpdateCallback) return [];

  const markers: ARMarker[] = [];

  arPoints.forEach((point) => {
    const distance = calculateDistance(
      userLocation!.lat,
      userLocation!.lng,
      point.lat,
      point.lng
    );

    // Skip points that are too far
    if (distance > MAX_VISIBLE_DISTANCE) return;

    // Calculate bearing from user to point
    const bearing = calculateBearing(
      userLocation!.lat,
      userLocation!.lng,
      point.lat,
      point.lng
    );

    // Calculate screen position
    const screenPos = worldToScreen(bearing, distance, deviceOrientation);

    // Calculate scale based on distance (closer = larger)
    const scale = Math.max(0.5, Math.min(1.5, 2 - distance / 200));

    // Calculate opacity based on distance
    const opacity = Math.max(0.3, 1 - distance / MAX_VISIBLE_DISTANCE);

    markers.push({
      point,
      screenPosition: screenPos,
      scale,
      opacity,
    });
  });

  // Sort by distance (closer first)
  markers.sort((a, b) => b.screenPosition.distance - a.screenPosition.distance);

  // Notify callback
  markersUpdateCallback(markers);

  return markers;
}

/**
 * Convert world coordinates to screen position
 */
function worldToScreen(
  targetBearing: number,
  distance: number,
  orientation: CameraOrientation
): ScreenPosition {
  // Calculate relative bearing
  let relativeBearing = targetBearing - orientation.yaw;

  // Normalize to -180 to 180
  while (relativeBearing > 180) relativeBearing -= 360;
  while (relativeBearing < -180) relativeBearing += 360;

  // Check if target is within horizontal FOV
  const isWithinHFOV = Math.abs(relativeBearing) < HORIZONTAL_FOV / 2;

  // Calculate horizontal screen position
  const x = isWithinHFOV
    ? SCREEN_WIDTH / 2 + (relativeBearing / (HORIZONTAL_FOV / 2)) * (SCREEN_WIDTH / 2)
    : relativeBearing > 0
    ? SCREEN_WIDTH + 50
    : -50;

  // Calculate vertical position based on pitch and device roll
  let verticalOffset = 0;

  if (Math.abs(orientation.pitch) < 30) {
    // Looking roughly horizontal
    verticalOffset = orientation.pitch * 3;
  } else if (orientation.pitch > 30) {
    // Looking up
    verticalOffset = -SCREEN_HEIGHT / 3;
  } else {
    // Looking down
    verticalOffset = SCREEN_HEIGHT / 4;
  }

  // Adjust for roll when holding phone at different angles
  const rollAdjustment = orientation.roll * 0.5;

  const y = SCREEN_HEIGHT / 2 + verticalOffset + rollAdjustment;

  return {
    x: Math.max(-100, Math.min(SCREEN_WIDTH + 100, x)),
    y: Math.max(-100, Math.min(SCREEN_HEIGHT + 100, y)),
    isVisible: isWithinHFOV && distance < MAX_VISIBLE_DISTANCE,
    distance,
  };
}

/**
 * Calculate distance between coordinates
 */
export function calculateDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

/**
 * Calculate bearing between coordinates
 */
function calculateBearing(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const lat1Rad = (lat1 * Math.PI) / 180;
  const lat2Rad = (lat2 * Math.PI) / 180;

  const y = Math.sin(dLng) * Math.cos(lat2Rad);
  const x =
    Math.cos(lat1Rad) * Math.sin(lat2Rad) -
    Math.sin(lat1Rad) * Math.cos(lat2Rad) * Math.cos(dLng);

  let bearing = (Math.atan2(y, x) * 180) / Math.PI;
  bearing = (bearing + 360) % 360;

  return Math.round(bearing);
}

/**
 * Get AR points by type
 */
export function getARPointsByType(type: ARPoint['type']): ARPoint[] {
  return arPoints.filter((p) => p.type === type);
}

/**
 * Find nearest AR point
 */
export function findNearestARPoint(lat: number, lng: number): ARPoint | null {
  let nearest: ARPoint | null = null;
  let minDistance = Infinity;

  arPoints.forEach((point) => {
    const distance = calculateDistance(lat, lng, point.lat, point.lng);
    if (distance < minDistance) {
      minDistance = distance;
      nearest = point;
    }
  });

  return nearest;
}

/**
 * Set target point for navigation
 */
export function setTarget(point: ARPoint): void {
  targetPoint = point;
  // Add to arPoints if not already there
  if (!arPoints.find(p => p.id === point.id)) {
    arPoints.push(point);
  }
  if (isARActive && userLocation) {
    calculateMarkers();
  }
}

/**
 * Get current target
 */
export function getTarget(): ARPoint | null {
  return targetPoint;
}

/**
 * Get direction arrow rotation
 */
export function getDirectionRotation(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number,
  deviceYaw: number
): number {
  const bearing = calculateBearing(fromLat, fromLng, toLat, toLng);
  let rotation = bearing - deviceYaw;

  // Normalize
  while (rotation > 180) rotation -= 360;
  while (rotation < -180) rotation += 360;

  return rotation;
}
