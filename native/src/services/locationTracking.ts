/**
 * Real-time Location Tracking Service
 * ===================================
 * خدمة تتبع الموقع الفعلي بدقة عالية
 */

import { Platform } from 'react-native';
import * as Location from 'expo-location';

// Location update configuration
interface TrackingConfig {
  accuracy?: Location.LocationAccuracy;
  timeInterval?: number;
  distanceInterval?: number;
  foregroundOnly?: boolean;
}

// Position callback type
type PositionCallback = (position: Location.LocationObject) => void;
type ErrorCallback = (error: Error) => void;

// موقع وهمي قرب بوابة الملك فهد للتجربة
const USE_MOCK_LOCATION = true; // ← غيّر إلى false للموقع الحقيقي

export function getMockPositionNearKingFahdGate(): Location.LocationObject {
  return {
    coords: {
      latitude: 21.4225,
      longitude: 39.8262,
      altitude: 300,
      accuracy: 5,
      altitudeAccuracy: 5,
      heading: 0,
      speed: 0,
    },
    timestamp: Date.now(),
  };
}

// Current mock position that can be updated
let currentMockPosition: Location.LocationObject = getMockPositionNearKingFahdGate();

/**
 * Update mock position manually (for AR joystick controls)
 */
export function updateMockPosition(lat: number, lng: number): void {
  currentMockPosition = {
    coords: {
      latitude: lat,
      longitude: lng,
      altitude: 300,
      accuracy: 5,
      altitudeAccuracy: 5,
      heading: 0,
      speed: 0,
    },
    timestamp: Date.now(),
  };
  lastPosition = currentMockPosition;
  // Notify all listeners
  notifyPositionUpdate(currentMockPosition);
  console.log('Mock position updated:', lat, lng);
}

let locationSubscription: Location.LocationSubscription | null = null;
let isTracking = false;
let lastPosition: Location.LocationObject | null = USE_MOCK_LOCATION ? getMockPositionNearKingFahdGate() : null;
let positionCallbacks: PositionCallback[] = [];
let errorCallbacks: ErrorCallback[] = [];

/**
 * Request location permissions
 */
export async function requestLocationPermissions(): Promise<boolean> {
  // Skip real permission request if using mock location
  if (USE_MOCK_LOCATION) {
    console.log('Mock location: skipping permission request');
    return true;
  }

  try {
    const { status: foregroundStatus } = await Location.requestForegroundPermissionsAsync();
    
    if (foregroundStatus !== 'granted') {
      console.log('Foreground location permission denied');
      return false;
    }

    // Request background permission if needed
    if (Platform.OS === 'ios' || Platform.OS === 'android') {
      const { status: backgroundStatus } = await Location.requestBackgroundPermissionsAsync();
      if (backgroundStatus !== 'granted') {
        console.log('Background location permission denied (optional)');
      }
    }

    return true;
  } catch (error) {
    console.error('Error requesting location permissions:', error);
    return false;
  }
}

/**
 * Check if location permissions are granted
 */
export async function hasLocationPermission(): Promise<boolean> {
  try {
    const { status } = await Location.getForegroundPermissionsAsync();
    return status === 'granted';
  } catch {
    return false;
  }
}

/**
 * Get current position once (or mock for testing)
 */

export async function getCurrentPosition(
  accuracy: Location.LocationAccuracy = Location.LocationAccuracy.BestForNavigation
): Promise<Location.LocationObject | null> {
  // Use mock location for testing near King Fahd Gate
  if (USE_MOCK_LOCATION) {
    const mockPos = getMockPositionNearKingFahdGate();
    lastPosition = mockPos;
    console.log('Using mock location near King Fahd Gate:', mockPos.coords.latitude, mockPos.coords.longitude);
    return mockPos;
  }

  try {
    const hasPermission = await hasLocationPermission();
    if (!hasPermission) {
      const granted = await requestLocationPermissions();
      if (!granted) return null;
    }

    const position = await Location.getCurrentPositionAsync({
      accuracy,
    });

    lastPosition = position;
    return position;
  } catch (error) {
    console.error('Error getting current position:', error);
    notifyError(error as Error);
    return null;
  }
}

/**
 * Start high-accuracy location tracking (or mock for testing)
 */
export async function startLocationTracking(
  config: TrackingConfig = {}
): Promise<boolean> {
  if (isTracking) {
    console.log('Location tracking already active');
    return true;
  }

  // Use mock location for testing
  if (USE_MOCK_LOCATION) {
    const mockPos = getMockPositionNearKingFahdGate();
    lastPosition = mockPos;
    notifyPositionUpdate(mockPos);
    
    // Send periodic mock updates
    const interval = setInterval(() => {
      const updatedMock = getMockPositionNearKingFahdGate();
      lastPosition = updatedMock;
      notifyPositionUpdate(updatedMock);
    }, 2000);
    
    locationSubscription = { remove: () => clearInterval(interval) } as any;
    isTracking = true;
    console.log('Mock location tracking started near King Fahd Gate');
    return true;
  }

  const {
    accuracy = Location.LocationAccuracy.BestForNavigation,
    timeInterval = 1000,
    distanceInterval = 1,
  } = config;

  try {
    const hasPermission = await hasLocationPermission();
    if (!hasPermission) {
      const granted = await requestLocationPermissions();
      if (!granted) return false;
    }

    locationSubscription = await Location.watchPositionAsync(
      {
        accuracy,
        timeInterval,
        distanceInterval,
      },
      (position) => {
        lastPosition = position;
        notifyPositionUpdate(position);
      }
    );

    isTracking = true;
    console.log('High-accuracy location tracking started');
    return true;
  } catch (error) {
    console.error('Error starting location tracking:', error);
    notifyError(error as Error);
    return false;
  }
}

/**
 * Stop location tracking
 */
export function stopLocationTracking(): void {
  if (locationSubscription) {
    locationSubscription.remove();
    locationSubscription = null;
  }
  isTracking = false;
  console.log('Location tracking stopped');
}

/**
 * Subscribe to position updates
 */
export function onPositionUpdate(callback: PositionCallback): () => void {
  positionCallbacks.push(callback);
  
  // Return unsubscribe function
  return () => {
    positionCallbacks = positionCallbacks.filter((cb) => cb !== callback);
  };
}

/**
 * Subscribe to errors
 */
export function onLocationError(callback: ErrorCallback): () => void {
  errorCallbacks.push(callback);
  
  // Return unsubscribe function
  return () => {
    errorCallbacks = errorCallbacks.filter((cb) => cb !== callback);
  };
}

/**
 * Get last known position (or mock position for testing)
 */
export function getLastPosition(): Location.LocationObject | null {
  if (USE_MOCK_LOCATION) {
    return currentMockPosition;
  }
  return lastPosition;
}

/**
 * Check if tracking is active
 */
export function isLocationTracking(): boolean {
  return isTracking;
}

/**
 * Calculate distance between two coordinates (meters)
 */
export function calculateDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000; // Earth's radius in meters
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
 * Calculate bearing between two points (degrees)
 */
export function calculateBearing(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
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
 * Check if user is on track (within tolerance)
 */
export function isOnTrack(
  userLat: number,
  userLng: number,
  routeCoords: Array<{ lat: number; lng: number }>,
  tolerance: number = 20
): { isOnTrack: boolean; nearestIndex: number; distance: number } {
  let minDistance = Infinity;
  let nearestIndex = -1;

  for (let i = 0; i < routeCoords.length; i++) {
    const dist = calculateDistance(
      userLat,
      userLng,
      routeCoords[i].lat,
      routeCoords[i].lng
    );
    if (dist < minDistance) {
      minDistance = dist;
      nearestIndex = i;
    }
  }

  return {
    isOnTrack: minDistance <= tolerance,
    nearestIndex,
    distance: minDistance,
  };
}

// Internal: Notify all position callbacks
function notifyPositionUpdate(position: Location.LocationObject): void {
  positionCallbacks.forEach((callback) => {
    try {
      callback(position);
    } catch (error) {
      console.error('Error in position callback:', error);
    }
  });
}

// Internal: Notify all error callbacks
function notifyError(error: Error): void {
  errorCallbacks.forEach((callback) => {
    try {
      callback(error);
    } catch {
      // Ignore callback errors
    }
  });
}
