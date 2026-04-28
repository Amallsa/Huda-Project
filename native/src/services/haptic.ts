/**
 * Haptic Feedback Service
 * ========================
 * خدمة الاهتزاز للتنبيهات أثناء الملاحة
 */

import { Platform } from 'react-native';

// Lazy load haptics to avoid errors on unsupported platforms
let Haptics: any = null;
try {
  Haptics = require('expo-haptics');
} catch {
  console.log('expo-haptics not available');
}

// Vibration pattern for web fallback
const canUseVibration = Platform.OS !== 'web' || 'vibrate' in navigator;

/**
 * Light impact feedback
 */
export async function lightImpact(): Promise<void> {
  if (!Haptics) {
    if (canUseVibration && Platform.OS === 'web') {
      navigator.vibrate?.(10);
    }
    return;
  }
  
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch {
    // Ignore errors
  }
}

/**
 * Medium impact feedback
 */
export async function mediumImpact(): Promise<void> {
  if (!Haptics) {
    if (canUseVibration && Platform.OS === 'web') {
      navigator.vibrate?.(20);
    }
    return;
  }
  
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  } catch {
    // Ignore errors
  }
}

/**
 * Heavy impact feedback
 */
export async function heavyImpact(): Promise<void> {
  if (!Haptics) {
    if (canUseVibration) {
      if (Platform.OS === 'web') {
        navigator.vibrate?.([50, 30, 50]);
      } else if (Platform.OS === 'android') {
        // Use React Native Vibration as fallback
        const { Vibration } = require('react-native');
        Vibration.vibrate([0, 100, 50, 100]);
      }
    }
    return;
  }
  
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
  } catch {
    // Ignore errors
  }
}

/**
 * Success notification
 */
export async function success(): Promise<void> {
  if (!Haptics) {
    if (canUseVibration) {
      if (Platform.OS === 'web') {
        navigator.vibrate?.([20, 50, 20]);
      } else if (Platform.OS === 'android') {
        const { Vibration } = require('react-native');
        Vibration.vibrate([0, 50, 50, 50]);
      }
    }
    return;
  }
  
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } catch {
    // Ignore errors
  }
}

/**
 * Warning notification
 */
export async function warning(): Promise<void> {
  if (!Haptics) {
    if (canUseVibration) {
      if (Platform.OS === 'web') {
        navigator.vibrate?.([40, 100, 40, 100, 40]);
      } else if (Platform.OS === 'android') {
        const { Vibration } = require('react-native');
        Vibration.vibrate([0, 100, 100, 100, 100, 100]);
      }
    }
    return;
  }
  
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  } catch {
    // Ignore errors
  }
}

/**
 * Error notification
 */
export async function error(): Promise<void> {
  if (!Haptics) {
    if (canUseVibration) {
      if (Platform.OS === 'web') {
        navigator.vibrate?.([80, 50, 80, 50, 80]);
      } else if (Platform.OS === 'android') {
        const { Vibration } = require('react-native');
        Vibration.vibrate([0, 200, 100, 200]);
      }
    }
    return;
  }
  
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
  } catch {
    // Ignore errors
  }
}

/**
 * Approaching turn - pattern vibration
 */
export async function approachingTurn(): Promise<void> {
  if (!Haptics) {
    if (canUseVibration) {
      if (Platform.OS === 'web') {
        navigator.vibrate?.([30, 100, 30]);
      } else if (Platform.OS === 'android') {
        const { Vibration } = require('react-native');
        Vibration.vibrate([0, 50, 100, 50]);
      }
    }
    return;
  }
  
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  } catch {
    // Ignore errors
  }
}

/**
 * Turn now - strong vibration
 */
export async function turnNow(): Promise<void> {
  if (!Haptics) {
    if (canUseVibration) {
      if (Platform.OS === 'web') {
        navigator.vibrate?.([100, 50, 100]);
      } else if (Platform.OS === 'android') {
        const { Vibration } = require('react-native');
        Vibration.vibrate([0, 150, 100, 150]);
      }
    }
    return;
  }
  
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setTimeout(async () => {
      try {
        await Haptics?.impactAsync?.(Haptics?.ImpactFeedbackStyle?.Heavy);
      } catch {}
    }, 150);
  } catch {
    // Ignore errors
  }
}

/**
 * Destination reached - celebration pattern
 */
export async function destinationReached(): Promise<void> {
  if (!Haptics) {
    if (canUseVibration) {
      if (Platform.OS === 'web') {
        navigator.vibrate?.([50, 30, 50, 30, 100]);
      } else if (Platform.OS === 'android') {
        const { Vibration } = require('react-native');
        Vibration.vibrate([0, 50, 50, 50, 100, 100]);
      }
    }
    return;
  }
  
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setTimeout(async () => {
      try {
        await Haptics?.impactAsync?.(Haptics?.ImpactFeedbackStyle?.Light);
      } catch {}
    }, 100);
    setTimeout(async () => {
      try {
        await Haptics?.impactAsync?.(Haptics?.ImpactFeedbackStyle?.Medium);
      } catch {}
    }, 200);
  } catch {
    // Ignore errors
  }
}

/**
 * Wrong direction warning
 */
export async function wrongDirection(): Promise<void> {
  if (!Haptics) {
    if (canUseVibration) {
      if (Platform.OS === 'web') {
        navigator.vibrate?.([100, 50, 50, 50, 100]);
      } else if (Platform.OS === 'android') {
        const { Vibration } = require('react-native');
        Vibration.vibrate([0, 200, 100, 100, 200]);
      }
    }
    return;
  }
  
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    setTimeout(async () => {
      try {
        await Haptics?.notificationAsync?.(Haptics?.NotificationFeedbackType?.Error);
      } catch {}
    }, 300);
  } catch {
    // Ignore errors
  }
}

/**
 * Check if haptics is available
 */
export function isHapticsAvailable(): boolean {
  return Haptics !== null || canUseVibration;
}
