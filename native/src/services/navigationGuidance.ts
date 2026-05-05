/**
 * Navigation Guidance Service
 * ===========================
 * خدمة التوجيه أثناء الملاحة مع التنبيهات والتحذيرات
 */

import { getI18n } from '../i18n/i18n';
import * as voiceGuidance from './voiceGuidance';
import * as haptic from './haptic';
import { isOnTrack, calculateDistance, calculateBearing } from './locationTracking';
import { ColabRouteStep, ColabRouteResponse } from './colabRouting';

// Types
interface NavigationStep {
  instruction: string;
  instruction_en?: string;
  distance: number;
  icon: string;
  floor?: number;
  floor_change?: number;
  step_type?: string;
  duration_s?: number;
  locationName?: string; // Gate name or landmark
}

interface GuidanceConfig {
  announceDistance: number; // Distance to announce turn (meters)
  hapticDistance: number; // Distance for haptic feedback (meters)
  offTrackThreshold: number; // Distance to consider off-track (meters)
  recalculateThreshold: number; // Distance to trigger recalculation (meters)
}

// State
let isGuidanceActive = false;
let currentSteps: NavigationStep[] = [];
let currentStepIndex = 0;
let userPosition: { lat: number; lng: number; heading: number } | null = null;
let lastAnnouncedStep = -1;
let isMuted = false;
let isHapticEnabled = true;
let config: GuidanceConfig = {
  announceDistance: 30,
  hapticDistance: 20,
  offTrackThreshold: 50,
  recalculateThreshold: 100,
};

// POI data will be fetched from API
let poiCache: Record<string, { ar: string; en: string; location: { lat: number; lng: number } }> = {};

// Colab routing result cache
let colabRouteResult: ColabRouteResponse | null = null;
let colabCurrentStepIndex = 0;

/**
 * Load POI data from API
 */
export async function loadPOIFromAPI(): Promise<void> {
  try {
    const API_URL = process.env.EXPO_PUBLIC_API_URL;
    const res = await fetch(`${API_URL}/pois`);
    if (res.ok) {
      const json = await res.json();
      const pois = json.data ?? json.pois ?? [];
      poiCache = {};
      pois.forEach((p: any) => {
        const id = p.id || p.code;
        if (id) {
          poiCache[id] = {
            ar: p.name_ar || p.name,
            en: p.name_en || p.name,
            location: {
              lat: p.latitude ?? p.lat,
              lng: p.longitude ?? p.lng,
            },
          };
        }
      });
    }
  } catch (e) {
    console.log('Failed to load POIs:', e);
  }
}

/**
 * Get POI name from cache or return generic name
 */
function getPOIName(poiId?: string): { ar: string; en: string } {
  if (!poiId) return { ar: 'الوجهة', en: 'Destination' };
  return poiCache[poiId] || { ar: poiId, en: poiId };
}

/**
 * Start navigation guidance
 */
/**
 * Start navigation guidance with Colab route
 */
export function startColabGuidance(
  routeResult: ColabRouteResponse,
  guidanceConfig?: Partial<GuidanceConfig>
): void {
  if (guidanceConfig) {
    config = { ...config, ...guidanceConfig };
  }

  colabRouteResult = routeResult;
  colabCurrentStepIndex = 0;
  
  // Convert Colab steps to our format
  currentSteps = routeResult.steps.map(step => ({
    instruction: step.instruction,
    instruction_en: step.instruction_en,
    distance: step.distance_m,
    icon: step.icon,
    floor: step.floor,
    floor_change: step.floor_change,
    step_type: step.step_type,
    duration_s: step.duration_s,
    locationName: step.nearby_poi,
  }));
  
  currentStepIndex = 0;
  lastAnnouncedStep = -1;
  isGuidanceActive = true;

  // Initial guidance
  if (currentSteps.length > 0) {
    const firstStep = currentSteps[0];
    voiceGuidance.speakInstruction(
      firstStep.instruction,
      firstStep.distance,
      firstStep.locationName
    );
  }

  console.log('Colab navigation guidance started with', currentSteps.length, 'steps');
}

export function startGuidance(
  steps: NavigationStep[],
  guidanceConfig?: Partial<GuidanceConfig>
): void {
  if (guidanceConfig) {
    config = { ...config, ...guidanceConfig };
  }

  currentSteps = steps;
  currentStepIndex = 0;
  lastAnnouncedStep = -1;
  isGuidanceActive = true;

  // Enhance steps with location names
  currentSteps = enhanceStepsWithNames(steps);

  // Initial guidance
  if (steps.length > 0) {
    const firstStep = currentSteps[0];
    voiceGuidance.speakInstruction(
      firstStep.instruction,
      firstStep.distance,
      firstStep.locationName
    );
  }

  console.log('Navigation guidance started with', steps.length, 'steps');
}

/**
 * Stop navigation guidance
 */
export function stopGuidance(): void {
  isGuidanceActive = false;
  voiceGuidance.stopSpeaking();
  currentSteps = [];
  currentStepIndex = 0;
  console.log('Navigation guidance stopped');
}

/**
 * Update user position and provide guidance
 */
export function updatePosition(
  lat: number,
  lng: number,
  heading: number = 0,
  routeCoords?: Array<{ lat: number; lng: number }>
): void {
  if (!isGuidanceActive) return;

  userPosition = { lat, lng, heading };

  // Check if on track
  if (routeCoords) {
    const trackStatus = isOnTrack(lat, lng, routeCoords, config.offTrackThreshold);

    if (!trackStatus.isOnTrack) {
      // User is off track
      handleOffTrack(trackStatus.distance);
      return;
    }
  }

  // Check current step progress
  checkStepProgress();
}

/**
 * Check progress on current step
 */
function checkStepProgress(): void {
  if (currentStepIndex >= currentSteps.length) {
    // Reached destination
    voiceGuidance.speakDestinationReached();
    haptic.destinationReached();
    stopGuidance();
    return;
  }

  const currentStep = currentSteps[currentStepIndex];

  if (!userPosition) return;

  // Calculate distance to current step
  const distanceToStep = calculateDistance(
    userPosition.lat,
    userPosition.lng,
    0, // Will be calculated from step coordinates
    0
  );

  // Check if step is complete (we'll use a simple distance check)
  // In real implementation, this would check against the actual step coordinate
  const distanceFromStep = Math.abs(distanceToStep - currentStep.distance);

  if (distanceFromStep < 10) {
    // Completed current step
    completeCurrentStep();
  } else if (distanceFromStep <= config.announceDistance && lastAnnouncedStep !== currentStepIndex) {
    // Approaching turn - announce
    announceTurn(currentStep, distanceFromStep);
  } else if (distanceFromStep <= config.hapticDistance && lastAnnouncedStep === currentStepIndex) {
    // Very close - haptic feedback
    haptic.turnNow();
  }
}

/**
 * Complete current step and move to next
 */
function completeCurrentStep(): void {
  currentStepIndex++;

  if (currentStepIndex < currentSteps.length) {
    const nextStep = currentSteps[currentStepIndex];
    lastAnnouncedStep = currentStepIndex;

    // Announce next step
    voiceGuidance.speakInstruction(
      nextStep.instruction,
      nextStep.distance,
      nextStep.locationName
    );

    // Haptic feedback
    haptic.success();
  }
}

/**
 * Announce approaching turn
 */
function announceTurn(step: NavigationStep, distance: number): void {
  lastAnnouncedStep = currentStepIndex;

  // Determine turn type
  const turnType = getTurnTypeFromInstruction(step.instruction);

  // Announce
  voiceGuidance.speakTurn(turnType, distance);

  // Haptic feedback
  haptic.approachingTurn();
}

/**
 * Handle off-track situation
 */
function handleOffTrack(distanceOffTrack: number): void {
  if (distanceOffTrack > config.recalculateThreshold) {
    // Too far off - recalculate needed
    voiceGuidance.speakWrongDirection();
    haptic.wrongDirection();
  } else {
    // Warning only
    voiceGuidance.speakInstruction('يرجى العودة للمسار الصحيح');
    haptic.warning();
  }
}

/**
 * Get turn type from instruction text
 */
function getTurnTypeFromInstruction(instruction: string): 'left' | 'right' | 'straight' | 'slightLeft' | 'slightRight' | 'uTurn' {
  const lower = instruction.toLowerCase();

  if (lower.includes('يسار') || lower.includes('left')) {
    if (lower.includes('قليلاً') || lower.includes('slight')) {
      return 'slightLeft';
    }
    return 'left';
  }

  if (lower.includes('يمين') || lower.includes('right')) {
    if (lower.includes('قليلاً') || lower.includes('slight')) {
      return 'slightRight';
    }
    return 'right';
  }

  if (lower.includes('خلف') || lower.includes('u-turn') || lower.includes('back')) {
    return 'uTurn';
  }

  return 'straight';
}

/**
 * Enhance steps with location names
 */
function enhanceStepsWithNames(steps: NavigationStep[]): NavigationStep[] {
  return steps.map((step) => {
    const locationName = findNearestGateOrLandmark(step);
    return { ...step, locationName };
  });
}

/**
 * Find nearest gate or landmark for a step
 */
function findNearestGateOrLandmark(step: NavigationStep): string | undefined {
  // In a real implementation, this would compare step coordinates with gate locations
  // For now, we'll extract from instruction if it mentions a gate
  const instruction = step.instruction.toLowerCase();

  // Check for gate/POI mentions using cache from API
  for (const [key, poi] of Object.entries(poiCache)) {
    if (instruction.includes(poi.ar.toLowerCase()) || instruction.includes(poi.en.toLowerCase())) {
      return key;
    }
  }

  // Check for landmarks
  if (instruction.includes('كعبة') || instruction.includes('kaaba')) {
    return 'kaaba';
  }
  if (instruction.includes('صفا') || instruction.includes('safa')) {
    return 'safa';
  }
  if (instruction.includes('مروة') || instruction.includes('marwa')) {
    return 'marwa';
  }

  return undefined;
}

/**
 * Get formatted instruction with location name
 */
export function getFormattedInstruction(stepIndex: number): string {
  if (stepIndex >= currentSteps.length) {
    return getI18n().t('navigation.destinationReached');
  }

  const step = currentSteps[stepIndex];
  const i18n = getI18n();
  const lang = i18n.language;

  let instruction = lang === 'ar' ? step.instruction : (step.instruction_en || step.instruction);

  // Add location name if available from API cache
  if (step.locationName && poiCache[step.locationName]) {
    const poiName = lang === 'ar' ? poiCache[step.locationName].ar : poiCache[step.locationName].en;
    instruction += ` (${poiName})`;
  }

  return instruction;
}

/**
 * Get remaining distance
 */
export function getRemainingDistance(): number {
  if (!currentSteps.length || currentStepIndex >= currentSteps.length) {
    return 0;
  }

  let remaining = 0;
  for (let i = currentStepIndex; i < currentSteps.length; i++) {
    remaining += currentSteps[i].distance;
  }
  return remaining;
}

/**
 * Get estimated arrival time
 */
export function getEstimatedArrival(): number {
  let totalDuration = 0;
  for (let i = currentStepIndex; i < currentSteps.length; i++) {
    totalDuration += currentSteps[i].duration_s || 60;
  }
  return totalDuration;
}

/**
 * Set mute state
 */
export function setMuted(muted: boolean): void {
  isMuted = muted;
  voiceGuidance.setMuted(muted);
}

/**
 * Set haptic feedback enabled
 */
export function setHapticEnabled(enabled: boolean): void {
  isHapticEnabled = enabled;
}

/**
 * Check if guidance is active
 */
export function isGuidanceRunning(): boolean {
  return isGuidanceActive;
}

/**
 * Get current step index
 */
export function getCurrentStepIndex(): number {
  return currentStepIndex;
}

/**
 * Get total steps
 */
export function getTotalSteps(): number {
  return currentSteps.length;
}

/**
 * Get POI info by key from API cache
 */
export function getPOIInfo(key: string): { ar: string; en: string; location: { lat: number; lng: number } } | null {
  return poiCache[key] || null;
}

/**
 * Get all POIs from cache
 */
export function getAllPOIs(): Record<string, { ar: string; en: string; location: { lat: number; lng: number } }> {
  return poiCache;
}

/**
 * @deprecated Use getPOIInfo instead
 */
export function getGateInfo(key: string): { ar: string; en: string; location: { lat: number; lng: number } } | null {
  return getPOIInfo(key);
}

/**
 * @deprecated Use getAllPOIs instead
 */
export function getAllGates(): Record<string, { ar: string; en: string; location: { lat: number; lng: number } }> {
  return getAllPOIs();
}

// ─────────────────────────────────────────────────────────────────────────────
// Colab Routing Helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Get current Colab route result
 */
export function getColabRouteResult(): ColabRouteResponse | null {
  return colabRouteResult;
}

/**
 * Get current step in Colab route
 */
export function getCurrentColabStepIndex(): number {
  return colabCurrentStepIndex;
}

/**
 * Get path coordinates from Colab route
 */
export function getColabPathCoords(): Array<{ lat: number; lng: number; level: string }> {
  return colabRouteResult?.coords || [];
}

/**
 * Get target info from Colab route
 */
export function getColabTarget(): { name: string; lat: number; lng: number; type: string } | null {
  if (!colabRouteResult?.target) return null;
  return {
    name: colabRouteResult.target.name_ar || colabRouteResult.target.name,
    lat: colabRouteResult.target.lat,
    lng: colabRouteResult.target.lng,
    type: colabRouteResult.target.type,
  };
}

/**
 * Check if route is from Colab
 */
export function isColabRoute(): boolean {
  return colabRouteResult !== null;
}

/**
 * Get remaining distance in Colab route
 */
export function getColabRemainingDistance(): number {
  if (!colabRouteResult) return 0;
  return colabRouteResult.distance_m;
}

/**
 * Get estimated arrival time from Colab route
 */
export function getColabEstimatedTime(): number {
  if (!colabRouteResult) return 0;
  return colabRouteResult.total_time_min;
}
