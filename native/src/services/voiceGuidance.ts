/**
 * Voice Guidance Service
 * ======================
 * خدمة التعليمات الصوتية للملاحة
 */

import { Platform } from 'react-native';
import { getI18n } from '../i18n/i18n';

// Lazy load Speech to avoid errors when module not available
let Speech: any = null;
try {
  Speech = require('expo-speech');
} catch {
  console.log('expo-speech not available');
}

// Queue for voice instructions
let speechQueue: string[] = [];
let isSpeaking = false;
let isMuted = false;
let currentLanguage = 'ar';

/**
 * Initialize voice guidance
 */
export function initVoiceGuidance(language: string = 'ar') {
  currentLanguage = language === 'ar' ? 'ar-SA' : 'en-US';
}

/**
 * Speak a message
 */
export async function speak(message: string, priority: 'urgent' | 'high' | 'normal' = 'normal'): Promise<void> {
  if (isMuted || !message || !Speech) return;

  if (priority === 'urgent' || priority === 'high') {
    // Stop current speech for high/urgent priority
    await stopSpeaking();
    await speakInternal(message);
  } else {
    // Add to queue
    speechQueue.push(message);
    if (!isSpeaking) {
      processQueue();
    }
  }
}

/**
 * Speak immediately (internal)
 */
async function speakInternal(message: string): Promise<void> {
  if (!Speech) {
    isSpeaking = false;
    return Promise.resolve();
  }
  
  return new Promise((resolve) => {
    isSpeaking = true;
    
    const options = {
      language: currentLanguage,
      pitch: 1.0,
      rate: currentLanguage.startsWith('ar') ? 0.85 : 0.9,
      onDone: () => {
        isSpeaking = false;
        resolve();
      },
      onError: () => {
        isSpeaking = false;
        resolve();
      },
    };

    try {
      Speech.speak(message, options);
    } catch {
      isSpeaking = false;
      resolve();
    }
  });
}

/**
 * Process speech queue
 */
async function processQueue(): Promise<void> {
  if (speechQueue.length === 0 || isSpeaking || isMuted) return;

  const message = speechQueue.shift();
  if (message) {
    await speakInternal(message);
    processQueue();
  }
}

/**
 * Stop speaking
 */
export async function stopSpeaking(): Promise<void> {
  if (!Speech) {
    isSpeaking = false;
    speechQueue = [];
    return;
  }
  
  try {
    await Speech.stop();
    isSpeaking = false;
    speechQueue = [];
  } catch {
    // Ignore errors
  }
}

/**
 * Set mute state
 */
export function setMuted(muted: boolean): void {
  isMuted = muted;
  if (muted) {
    stopSpeaking();
  }
}

/**
 * Check if muted
 */
export function getMuted(): boolean {
  return isMuted;
}

/**
 * Toggle mute
 */
export function toggleMute(): boolean {
  isMuted = !isMuted;
  if (isMuted) {
    stopSpeaking();
  }
  return isMuted;
}

/**
 * Speak navigation instruction
 */
export async function speakInstruction(
  instruction: string,
  distance?: number,
  locationName?: string
): Promise<void> {
  const i18n = getI18n();
  const t = i18n.getResourceBundle(i18n.language, 'translation');
  
  let message = instruction;
  
  // Add location name if available
  if (locationName) {
    const locationText = t?.gates?.[locationName] || locationName;
    message += ` ${t?.navigation?.approaching || 'Approaching'} ${locationText}`;
  }
  
  // Add distance if available
  if (distance && distance > 0) {
    message += ` ${t?.voice?.inMeters || 'in'} ${Math.round(distance)} ${t?.navigation?.meters || 'meters'}`;
  }

  await speak(message, 'normal');
}

/**
 * Speak turn instruction
 */
export async function speakTurn(
  turnType: 'left' | 'right' | 'straight' | 'slightLeft' | 'slightRight' | 'uTurn',
  distance?: number
): Promise<void> {
  const i18n = getI18n();
  const t = i18n.getResourceBundle(i18n.language, 'translation');
  
  const turnMessages: Record<string, string> = {
    left: t?.voice?.turnLeft || 'Turn left',
    right: t?.voice?.turnRight || 'Turn right',
    straight: t?.voice?.goStraight || 'Continue straight',
    slightLeft: t?.voice?.slightLeft || 'Turn slight left',
    slightRight: t?.voice?.slightRight || 'Turn slight right',
    uTurn: t?.voice?.uTurn || 'Make a U-turn',
  };

  let message = turnMessages[turnType] || turnMessages.straight;
  
  if (distance) {
    message += ` ${t?.voice?.inMeters || 'in'} ${Math.round(distance)} ${t?.navigation?.meters || 'meters'}`;
  }

  await speak(message, 'high');
}

/**
 * Speak destination reached
 */
export async function speakDestinationReached(): Promise<void> {
  const i18n = getI18n();
  const t = i18n.getResourceBundle(i18n.language, 'translation');
  await speak(t?.voice?.destinationReached || 'You have reached your destination', 'high');
}

/**
 * Speak wrong direction warning
 */
export async function speakWrongDirection(): Promise<void> {
  const i18n = getI18n();
  const t = i18n.getResourceBundle(i18n.language, 'translation');
  await speak(t?.voice?.wrongDirection || 'You are going the wrong way. Please turn around.', 'high');
}

/**
 * Speak recalculating
 */
export async function speakRecalculating(): Promise<void> {
  const i18n = getI18n();
  const t = i18n.getResourceBundle(i18n.language, 'translation');
  await speak(t?.voice?.recalculating || 'Recalculating route', 'normal');
}

/**
 * Check if TTS is available
 */
export async function isTTSAvailable(): Promise<boolean> {
  if (!Speech) return false;
  
  try {
    const voices = await Speech.getAvailableVoicesAsync();
    return voices.length > 0;
  } catch {
    return false;
  }
}
