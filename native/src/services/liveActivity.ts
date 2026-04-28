/**
 * Live Activity Service for Dynamic Island Navigation
 * =====================================================
 * يعرض معلومات الملاحة في Dynamic Island على الآيفون
 * Using @kingstinct/react-native-activity-kit
 * 
 * ⚠️ يتطلب iOS native build (macOS + Xcode)
 */

import { Platform } from 'react-native';

// Lazy import to avoid crash when native module isn't available
let ActivityKit: any = null;
try {
  ActivityKit = require('@kingstinct/react-native-activity-kit').default;
} catch (e) {
  console.log('ActivityKit not available (requires iOS native build)');
}

// Types
export interface NavigationActivityData {
  destination: string;
  distance: string;
  eta: string;
  instruction: string;
  icon: string;
}

// Activity state for navigation
interface NavigationContentState {
  distance: string;
  eta: string;
  instruction: string;
  icon: string;
}

interface NavigationAttributes {
  destination: string;
}

let currentActivityId: string | null = null;

/**
 * التحقق من دعم Live Activity
 */
export async function isLiveActivitySupported(): Promise<boolean> {
  if (Platform.OS !== 'ios' || !ActivityKit) return false;
  
  try {
    return await ActivityKit.areActivitiesEnabled();
  } catch {
    return false;
  }
}

/**
 * بدء Live Activity للملاحة
 */
export async function startNavigationActivity(data: NavigationActivityData): Promise<string | null> {
  if (Platform.OS !== 'ios') return null;

  try {
    const supported = await isLiveActivitySupported();
    if (!supported) {
      console.log('Live Activities not supported on this device');
      return null;
    }

    // End any existing activity first
    if (currentActivityId) {
      await endNavigationActivity();
    }

    const activityId = await ActivityKit.startActivity({
      attributes: {
        destination: data.destination,
      },
      contentState: {
        distance: data.distance,
        eta: data.eta,
        instruction: data.instruction,
        icon: data.icon,
      },
    });

    currentActivityId = activityId;
    console.log('Navigation Live Activity started:', activityId);
    return activityId;
  } catch (error) {
    console.log('Failed to start Live Activity:', error);
    return null;
  }
}

/**
 * تحديث Live Activity
 */
export async function updateNavigationActivity(
  data: Partial<NavigationActivityData>
): Promise<void> {
  if (Platform.OS !== 'ios' || !currentActivityId || !ActivityKit) return;

  try {
    await ActivityKit.updateActivity(currentActivityId, {
      distance: data.distance ?? '',
      eta: data.eta ?? '',
      instruction: data.instruction ?? '',
      icon: data.icon ?? '',
    });
    console.log('Navigation Live Activity updated');
  } catch (error) {
    console.log('Failed to update Live Activity:', error);
  }
}

/**
 * إنهاء Live Activity
 */
export async function endNavigationActivity(): Promise<void> {
  if (Platform.OS !== 'ios' || !currentActivityId || !ActivityKit) return;

  try {
    await ActivityKit.endActivity(currentActivityId);
    console.log('Navigation Live Activity ended');
    currentActivityId = null;
  } catch (error) {
    console.log('Failed to end Live Activity:', error);
    currentActivityId = null;
  }
}

/**
 * إنهاء جميع Live Activities
 */
export async function endAllNavigationActivities(): Promise<void> {
  if (Platform.OS !== 'ios' || !ActivityKit) return;

  try {
    await ActivityKit.endAllActivities();
    currentActivityId = null;
    console.log('All Live Activities ended');
  } catch (error) {
    console.log('Failed to end all Live Activities:', error);
  }
}

/**
 * الحصول على ID النشاط الحالي
 */
export function getCurrentActivityId(): string | null {
  return currentActivityId;
}
