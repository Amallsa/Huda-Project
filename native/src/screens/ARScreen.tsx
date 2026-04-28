/**
 * Enhanced Augmented Reality Navigation Screen
 * =============================================
 * واجهة واقع معزز متكاملة مع:
 * - أسهم ثلاثية الأبعاد لكل اتجاه
 * - دعم الوضع العمودي للجوال
 * - تعليمات صوتية متقدمة
 * - بحث مباشر في الواقع المعزز
 * - اختيار موقع خارجي
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Animated,
  PanResponder,
  Alert,
  ScrollView,
  ActivityIndicator,
  TextInput,
  DeviceEventEmitter,
  Easing,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useTranslation } from 'react-i18next';
import { Ionicons, MaterialCommunityIcons, FontAwesome5 } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Accelerometer, Magnetometer } from 'expo-sensors';

// Services
import * as arService from '../services/arService';
import * as voiceGuidance from '../services/voiceGuidance';
import * as haptic from '../services/haptic';
import { getLastPosition, onPositionUpdate, updateMockPosition, calculateBearing } from '../services/locationTracking';
import * as navigationGuidance from '../services/navigationGuidance';
import { api, getAccessToken } from '../services/api';

// Types
interface ARMarker {
  point: {
    id: string;
    lat: number;
    lng: number;
    name: string;
    nameAr: string;
    type: string;
    icon: string;
    color: string;
  };
  screenPosition: {
    x: number;
    y: number;
    isVisible: boolean;
    distance: number;
  };
  scale: number;
  opacity: number;
}

interface Direction3D {
  icon: string;
  label: string;
  color: string;
  rotation: number;
  voicePrompt: string;
}

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');

// Enhanced 3D direction arrows with voice prompts - supports both languages
// Using FontAwesome5 valid icon names only
const getDirection3D = (lang: string): Record<string, Direction3D> => ({
  forward: {
    icon: 'arrow-up',
    label: lang === 'ar' ? 'امشِ للأمام' : 'Forward',
    color: '#22c55e',
    rotation: 0,
    voicePrompt: lang === 'ar' ? 'امشِ للأمام مباشرة' : 'Go straight ahead',
  },
  slightRight: {
    icon: 'location-arrow',
    label: lang === 'ar' ? 'يمين قليلاً' : 'Slight Right',
    color: '#84cc16',
    rotation: 45,
    voicePrompt: lang === 'ar' ? 'انعطف يميناً قليلاً' : 'Turn slightly right',
  },
  right: {
    icon: 'arrow-right',
    label: lang === 'ar' ? 'اتجه يميناً' : 'Right',
    color: '#eab308',
    rotation: 90,
    voicePrompt: lang === 'ar' ? 'اتجه يميناً' : 'Turn right',
  },
  sharpRight: {
    icon: 'reply',
    label: lang === 'ar' ? 'يمين حاد' : 'Sharp Right',
    color: '#f97316',
    rotation: 135,
    voicePrompt: lang === 'ar' ? 'انعطف يميناً بزاوية حادة' : 'Turn sharp right',
  },
  uTurn: {
    icon: 'undo',
    label: lang === 'ar' ? 'استدر للخلف' : 'U-Turn',
    color: '#ef4444',
    rotation: 180,
    voicePrompt: lang === 'ar' ? 'استدر للخلف' : 'Make a U-turn',
  },
  sharpLeft: {
    icon: 'reply',
    label: lang === 'ar' ? 'يسار حاد' : 'Sharp Left',
    color: '#f97316',
    rotation: -135,
    voicePrompt: lang === 'ar' ? 'انعطف يساراً بزاوية حادة' : 'Turn sharp left',
  },
  left: {
    icon: 'arrow-left',
    label: lang === 'ar' ? 'اتجه يساراً' : 'Left',
    color: '#eab308',
    rotation: -90,
    voicePrompt: lang === 'ar' ? 'اتجه يساراً' : 'Turn left',
  },
  slightLeft: {
    icon: 'location-arrow',
    label: lang === 'ar' ? 'يسار قليلاً' : 'Slight Left',
    color: '#84cc16',
    rotation: -45,
    voicePrompt: lang === 'ar' ? 'انعطف يساراً قليلاً' : 'Turn slightly left',
  },
  destination: {
    icon: 'flag',
    label: lang === 'ar' ? 'وصلت!' : 'Arrived!',
    color: '#8b5cf6',
    rotation: 0,
    voicePrompt: lang === 'ar' ? 'لقد وصلت إلى وجهتك' : 'You have reached your destination',
  },
});
const DIRECTION_3D = getDirection3D('ar'); // Default to Arabic for backward compatibility

// Icon mapper - converts emojis and invalid icon names to valid Ionicons names
const ICON_MAPPING: Record<string, string> = {
  // Emojis to Ionicons
  '🕋': 'cube',
  '🙏': 'hand-left',
  '🚶': 'walk',
  '📍': 'location',
  '🏥': 'medical',
  '🚌': 'bus',
  '📋': 'clipboard',
  '🚻': 'man',
  '💧': 'water',
  '🚪': 'enter',
  // Common invalid names
  'place': 'location',
  'mosque': 'home',
  'wc': 'man',
  'stairs': 'trending-up',
  'location': 'location',
  'star': 'star',
  'door-open': 'enter',
  'mountain': 'triangle',
  'train': 'subway',
  'flag': 'flag',
  'home': 'home',
};

function getValidIcon(iconName: string): string {
  if (!iconName) return 'location';
  // Check if it's an emoji or needs mapping
  const mapped = ICON_MAPPING[iconName];
  if (mapped) return mapped;
  // If it contains emoji characters, return default
  if (/[\u{1F300}-\u{1F9FF}]/u.test(iconName)) return 'location';
  return iconName;
}

// Check if icon is an emoji (should render as text, not Ionicons)
function isEmoji(iconName: string): boolean {
  if (!iconName) return false;
  return /[\u{1F300}-\u{1F9FF}]/u.test(iconName) || 
    ['🕋', '🙏', '🚶', '📍', '🏥', '🚌', '📋', '🚻', '💧', '🚪'].includes(iconName);
}

export default function ARScreen() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  const isRTL = i18n.language === 'ar';
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  
  // Get localized direction labels
  const DIRECTION_3D = getDirection3D(lang);
  const route = useRoute<any>();

  // State
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [markers, setMarkers] = useState<ARMarker[]>([]);
  const [currentDirection, setCurrentDirection] = useState<keyof typeof DIRECTION_3D>('forward');
  const [deviceOrientation, setDeviceOrientation] = useState<{ pitch: number; roll: number; yaw: number }>({ pitch: 0, roll: 0, yaw: 0 });
  const [isVerticalMode, setIsVerticalMode] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [mockUserPos, setMockUserPos] = useState<{ lat: number; lng: number }>({ lat: 21.4225, lng: 39.8262 });
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [showSearch, setShowSearch] = useState(false);
  const [navigationSteps, setNavigationSteps] = useState<any[]>([]);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isNavigating, setIsNavigating] = useState(false);
  const [distance, setDistance] = useState<string>('...');
  const [instruction, setInstruction] = useState<string>(t('navigation.straight'));
  const [isVoiceEnabled, setIsVoiceEnabled] = useState(true);
  const [isHapticEnabled, setIsHapticEnabled] = useState(true);
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [destination, setDestination] = useState<{ name: string; distance: number } | null>(
    route.params?.destination || null
  );
  const [pois, setPois] = useState<any[]>([]);
  const [loadingPois, setLoadingPois] = useState(true);
  const [selectedPoi, setSelectedPoi] = useState<any | null>(null);
  const [showPoiSelector, setShowPoiSelector] = useState(false);

  // Animated values
  const arrowRotation = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(SCREEN_H)).current;
  const radarRotation = useRef(new Animated.Value(0)).current;

  // Position tracking
  const positionSubscription = useRef<(() => void) | null>(null);

  // Voice tracking to prevent spam
  const lastSpokenDirection = useRef<string>('forward');
  const lastSpokenTime = useRef<number>(0);

  // Camera ref
  const cameraRef = useRef<CameraView>(null);

  // Initialize target from route params immediately
  useEffect(() => {
    if (route.params?.targetLocation && route.params?.targetName) {
      const { lat, lng } = route.params.targetLocation;
      targetLocationRef.current = { lat, lng };
      
      // Calculate distance immediately
      const position = getLastPosition();
      let dist = 0;
      if (position) {
        dist = arService.calculateDistance(
          position.coords.latitude,
          position.coords.longitude,
          lat,
          lng
        );
      }
      
      setDestination({ name: route.params.targetName, distance: dist });
      setDistance(`${dist}m`);
      setSelectedPoi({
        id: 'external_' + Date.now(),
        lat,
        lng,
        name: route.params.targetName,
        nameAr: route.params.targetName,
        type: 'external',
        icon: 'flag',
        color: '#D4AF37',
      });
      arService.setTarget({
        id: 'external_' + Date.now(),
        lat,
        lng,
        name: route.params.targetName,
        nameAr: route.params.targetName,
        type: 'external',
        icon: 'flag',
        color: '#D4AF37',
      });
      console.log('AR: Target initialized:', route.params.targetName, { lat, lng }, 'distance:', dist);
    }
  }, []); // Empty dependency array - run once on mount

  // Device orientation tracking for vertical mode
  useEffect(() => {
    Accelerometer.setUpdateInterval(100);
    Magnetometer.setUpdateInterval(100);
    
    const accelSub = Accelerometer.addListener(({ x, y, z }) => {
      const pitch = Math.atan2(y, Math.sqrt(x * x + z * z)) * (180 / Math.PI);
      const roll = Math.atan2(-x, Math.sqrt(y * y + z * z)) * (180 / Math.PI);
      
      setDeviceOrientation(prev => ({ ...prev, pitch, roll }));
      setIsVerticalMode(Math.abs(pitch) < 45); // Phone held vertically when pitch is small
    });
    
    const magnetSub = Magnetometer.addListener(({ x, y }) => {
      let heading = Math.atan2(y, x) * (180 / Math.PI);
      heading = (heading + 360) % 360;
      setDeviceOrientation(prev => ({ ...prev, yaw: heading }));
    });
    
    return () => {
      accelSub.remove();
      magnetSub.remove();
    };
  }, []);

  // Pan responder for swipe gestures
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderMove: (_, gestureState) => {
        // Handle swipe gestures for direction changes
        if (gestureState.dx > 50) {
          setCurrentDirection('right');
        } else if (gestureState.dx < -50) {
          setCurrentDirection('left');
        } else if (gestureState.dy > 50) {
          setCurrentDirection('backward');
        } else if (gestureState.dy < -50) {
          setCurrentDirection('forward');
        }
      },
      onPanResponderRelease: () => {
        // Reset direction after gesture
        setTimeout(() => setCurrentDirection('forward'), 1000);
      },
    })
  ).current;

  // Fetch POIs from API
  useEffect(() => {
    fetchPois();
  }, []);

  const fetchPois = async () => {
    try {
      const token = await getAccessToken();
      const API_URL = process.env.EXPO_PUBLIC_API_URL;
      const res = await fetch(`${API_URL}/pois`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      if (res.ok) {
        const json = await res.json();
        const items = (json.data ?? json.pois ?? []).map((p: any) => ({
          id: p.id,
          lat: p.latitude ?? p.lat,
          lng: p.longitude ?? p.lng,
          name: p.name_en || p.name,
          nameAr: p.name_ar || p.name,
          type: p.category ?? 'poi',
          icon: p.icon || 'location',
          color: p.color || '#1B5E3B',
          category: p.category,
        }));
        setPois(items);
        // Initialize AR with API POIs
        arService.initAR(items);
      } else {
        // Fallback: use HARAM_AR_POINTS if API fails
        arService.initAR();
      }
    } catch (e) {
      console.log('POIs fetch failed:', e);
      arService.initAR(); // fallback
    } finally {
      setLoadingPois(false);
    }
  };

  // Initialize
  useEffect(() => {
    checkPermissions();
    startPositionTracking();

    // Start voice guidance
    voiceGuidance.initVoiceGuidance(i18n.language);

    // Animate in
    Animated.spring(slideAnim, {
      toValue: 0,
      friction: 8,
      tension: 40,
      useNativeDriver: true,
    }).start();

    // Start pulse animation
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.3,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ]),
    ).start();

    // Start radar rotation animation
    Animated.loop(
      Animated.timing(radarRotation, {
        toValue: 360,
        duration: 3000,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    ).start();

    // Start pulse animation for markers
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.3,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    ).start();

    return () => {
      arService.stopAR();
      if (positionSubscription.current) {
        positionSubscription.current();
      }
      voiceGuidance.stopSpeaking();
    };
  }, []);

  // Check camera permissions
  const [permission, requestPermission] = useCameraPermissions();
  
  const checkPermissions = async () => {
    const { granted } = await requestPermission();
    setHasPermission(granted ?? false);
  };

  // Initialize AR
  const initAR = () => {
    arService.startAR((newMarkers) => {
      setMarkers(newMarkers);
    });
  };

  // Select external POI for AR
  const selectPoiForAR = (poi: any) => {
    setSelectedPoi(poi);
    setDestination({ name: poi.nameAr, distance: 0 });
    setShowPoiSelector(false);
    
    // Add this POI to AR and set as target
    arService.setTarget(poi);
    
    // Update distance
    const userPos = getLastPosition();
    if (userPos) {
      const dist = arService.calculateDistance(
        userPos.coords.latitude,
        userPos.coords.longitude,
        poi.lat,
        poi.lng
      );
      setDistance(`${dist}m`);
      setDestination({ name: poi.nameAr, distance: dist });
    }
    
    // Voice announcement
    if (isVoiceEnabled) {
      const destName = lang === 'ar' ? poi.nameAr : poi.name;
      const msg = lang === 'ar' ? `الوجهة: ${destName}` : `Destination: ${destName}`;
      voiceGuidance.speak(msg, 'urgent');
    }
  };

  // Handle external location from route params AND DeviceEventEmitter
  useEffect(() => {
    const handleExternalTarget = (target: { lat: number; lng: number }, name: string) => {
      console.log('AR: Setting target', name, target);
      
      // Update target location ref immediately
      targetLocationRef.current = { lat: target.lat, lng: target.lng };
      
      setSelectedPoi({
        id: 'external_' + Date.now(),
        lat: target.lat,
        lng: target.lng,
        name: name,
        nameAr: name,
        type: 'external',
        icon: 'flag',
        color: '#D4AF37',
      });
      arService.setTarget({
        id: 'external_' + Date.now(),
        lat: target.lat,
        lng: target.lng,
        name: name,
        nameAr: name,
        type: 'external',
        icon: 'flag',
        color: '#D4AF37',
      });
      
      // Calculate initial distance immediately
      const userPos = getLastPosition();
      if (userPos) {
        const dist = arService.calculateDistance(
          userPos.coords.latitude,
          userPos.coords.longitude,
          target.lat,
          target.lng
        );
        console.log('AR: Initial distance calculated', dist, 'm');
        setDistance(`${dist}m`);
        setDestination({ name, distance: dist });
      } else {
        // Set destination without distance until we get position
        setDestination({ name, distance: 0 });
      }
      
      if (isVoiceEnabled) {
        const msg = lang === 'ar' ? `تم تحديد ${name} كوجهة` : `${name} set as destination`;
        voiceGuidance.speak(msg, 'urgent');
      }
    };

    // Check route params first
    if (route.params?.targetLocation) {
      handleExternalTarget(route.params.targetLocation, route.params.targetName || 'الوجهة');
    }

    // Also listen for DeviceEventEmitter (for edge cases)
    const subscription = DeviceEventEmitter.addListener('navigateToAR', (data: { location: { lat: number; lng: number }; name: string }) => {
      handleExternalTarget(data.location, data.name);
    });
    
    return () => subscription.remove();
  }, [route.params?.targetLocation, route.params?.targetName, isVoiceEnabled]);

  // Ref to track target location dynamically (avoids closure issues)
  const targetLocationRef = useRef<{ lat: number; lng: number } | null>(null);
  
  // Initialize targetLocationRef immediately on mount if target is provided
  if (route.params?.targetLocation && !targetLocationRef.current) {
    targetLocationRef.current = { lat: route.params.targetLocation.lat, lng: route.params.targetLocation.lng };
    console.log('AR: Target location set from route params:', route.params.targetLocation);
  }

  // Update ref when selectedPoi or route params change
  useEffect(() => {
    if (selectedPoi) {
      targetLocationRef.current = { lat: selectedPoi.lat, lng: selectedPoi.lng };
    } else if (route.params?.targetLocation) {
      targetLocationRef.current = { lat: route.params.targetLocation.lat, lng: route.params.targetLocation.lng };
    }
  }, [selectedPoi, route.params?.targetLocation]);

  // Start position tracking
  const startPositionTracking = () => {
    // Get initial position and update distance
    const updateDistanceFromPosition = (userLat: number, userLng: number) => {
      arService.updateUserLocation(userLat, userLng);

      // Update distance display with real calculation
      const target = targetLocationRef.current;
      
      if (target) {
        const dist = arService.calculateDistance(userLat, userLng, target.lat, target.lng);
        console.log('AR: Distance updated', dist, 'm');
        setDistance(`${dist}m`);
        setDestination(prev => prev ? { ...prev, distance: dist } : { name: t('navigation.destination'), distance: dist });
      }
    };

    // Try to get last known position immediately
    const lastPosition = getLastPosition();
    if (lastPosition) {
      updateDistanceFromPosition(
        lastPosition.coords.latitude,
        lastPosition.coords.longitude
      );
    }

    // Subscribe to position updates
    positionSubscription.current = onPositionUpdate((pos) => {
      updateDistanceFromPosition(
        pos.coords.latitude,
        pos.coords.longitude
      );
    });
  };

  // Handle direction button press with 3D arrows
  const handleDirection = (direction: keyof typeof DIRECTION_3D) => {
    setCurrentDirection(direction);
    const dir3D = DIRECTION_3D[direction];

    setInstruction(dir3D.label);

    // Animate 3D arrow
    Animated.spring(arrowRotation, {
      toValue: dir3D.rotation,
      friction: 5,
      tension: 40,
      useNativeDriver: true,
    }).start();

    // Voice guidance - only speak when manually triggered (not automatic)
    // Removed automatic voice to prevent speaking on its own

    // Direction-specific haptic patterns
    if (isHapticEnabled) {
      if (direction === 'uTurn') {
        haptic.error(); // Strong warning for U-turn
      } else if (direction.includes('sharp')) {
        haptic.heavyImpact(); // Strong for sharp turns
      } else {
        haptic.mediumImpact(); // Normal for slight turns
      }
    }

    // Voice guidance - speak the direction clearly
    if (isVoiceEnabled) {
      const voiceMap: Record<string, string> = {
        'forward': 'امشِ للأمام',
        'left': 'اتجه يساراً',
        'right': 'اتجه يميناً',
        'slightLeft': 'انعطف يساراً قليلاً',
        'slightRight': 'انعطف يميناً قليلاً',
        'sharpLeft': 'دور يساراً بقوة',
        'sharpRight': 'دور يميناً بقوة',
        'uTurn': 'استدر للخلف',
      };
      const voiceText = voiceMap[direction] || dir3D.voicePrompt;
      voiceGuidance.speak(voiceText, 'urgent');
    }

    // Auto reset after 4 seconds
    setTimeout(() => {
      setCurrentDirection('forward');
      setInstruction(DIRECTION_3D.forward.label);
      Animated.spring(arrowRotation, {
        toValue: 0,
        friction: 5,
        tension: 40,
      }).start();
      setTimeout(() => updateDirectionToTarget(), 100);
    }, 4000);
  };

  // Automatically calculate and show direction to target
  const updateDirectionToTarget = () => {
    const position = getLastPosition();
    const target = targetLocationRef.current;
    if (!position || !target) return;

    const userLat = position.coords.latitude;
    const userLng = position.coords.longitude;
    
    // Calculate bearing to target
    const bearing = calculateBearing(userLat, userLng, target.lat, target.lng);
    const heading = position.coords.heading || 0;
    
    // Calculate relative angle
    let angle = bearing - heading;
    while (angle < -180) angle += 360;
    while (angle > 180) angle -= 360;
    
    // Determine direction based on angle
    let direction: keyof typeof DIRECTION_3D = 'forward';
    let arrowAngle = 0;
    
    if (Math.abs(angle) <= 15) {
      direction = 'forward';
      arrowAngle = 0;
    } else if (angle > 15 && angle <= 45) {
      direction = 'slightRight';
      arrowAngle = -30;
    } else if (angle < -15 && angle >= -45) {
      direction = 'slightLeft';
      arrowAngle = 30;
    } else if (angle > 45 && angle <= 135) {
      direction = 'right';
      arrowAngle = -90;
    } else if (angle < -45 && angle >= -135) {
      direction = 'left';
      arrowAngle = 90;
    } else if (angle > 135 || angle < -135) {
      direction = 'uTurn';
      arrowAngle = 180;
    }
    
    setCurrentDirection(direction);
    
    // Animate arrow to point to target
    Animated.spring(arrowRotation, {
      toValue: arrowAngle,
      friction: 5,
      tension: 40,
      useNativeDriver: true,
    }).start();
    
    // Speak direction only if direction changed and cooldown passed
    if (isVoiceEnabled) {
      const now = Date.now();
      const timeSinceLastSpeak = now - lastSpokenTime.current;
      const directionChanged = lastSpokenDirection.current !== direction;
      
      // Only speak if direction changed AND at least 4 seconds passed
      if (directionChanged && timeSinceLastSpeak > 4000) {
        const voiceMap: Record<string, string> = {
          'forward': 'امشِ للأمام',
          'left': 'اتجه يساراً',
          'right': 'اتجه يميناً',
          'slightLeft': 'انعطف يساراً قليلاً',
          'slightRight': 'انعطف يميناً قليلاً',
          'uTurn': 'استدر للخلف',
        };
        const voiceText = voiceMap[direction];
        if (voiceText) {
          voiceGuidance.speak(voiceText, 'normal');
          lastSpokenDirection.current = direction;
          lastSpokenTime.current = now;
        }
      }
    }
  };

  const moveForward = () => {
    const step = 0.00002; // ~2 meters
    setMockUserPos(prev => {
      const target = targetLocationRef.current;
      if (!target) return prev;
      
      // Calculate bearing to target and move toward it
      const bearing = calculateBearing(prev.lat, prev.lng, target.lat, target.lng);
      const bearingRad = (bearing * Math.PI) / 180;
      
      // Move toward target (along bearing)
      const newPos = {
        lat: prev.lat + step * Math.cos(bearingRad),
        lng: prev.lng + step * Math.sin(bearingRad)
      };
      
      updateMockPosition(newPos.lat, newPos.lng);
      const dist = arService.calculateDistance(newPos.lat, newPos.lng, target.lat, target.lng);
      setDistance(`${dist}m`);
      setDestination(prevDest => prevDest ? { ...prevDest, distance: dist } : { name: t('navigation.destination'), distance: dist });
      setTimeout(() => updateDirectionToTarget(), 100);
      if (isHapticEnabled) haptic.mediumImpact();
      return newPos;
    });
  };

  const moveBackward = () => {
    const step = 0.00002; // ~2 meters
    setMockUserPos(prev => {
      const target = targetLocationRef.current;
      if (!target) return prev;
      
      // Calculate bearing to target and move away from it (opposite direction)
      const bearing = calculateBearing(prev.lat, prev.lng, target.lat, target.lng);
      const oppositeBearing = bearing + 180;
      const bearingRad = (oppositeBearing * Math.PI) / 180;
      
      const newPos = {
        lat: prev.lat + step * Math.cos(bearingRad),
        lng: prev.lng + step * Math.sin(bearingRad)
      };
      
      updateMockPosition(newPos.lat, newPos.lng);
      const dist = arService.calculateDistance(newPos.lat, newPos.lng, target.lat, target.lng);
      setDistance(`${dist}m`);
      setDestination(prevDest => prevDest ? { ...prevDest, distance: dist } : { name: t('navigation.destination'), distance: dist });
      setTimeout(() => updateDirectionToTarget(), 100);
      if (isHapticEnabled) haptic.mediumImpact();
      return newPos;
    });
  };

  const moveLeft = () => {
    const step = 0.00002; // ~2 meters
    setMockUserPos(prev => {
      const target = targetLocationRef.current;
      if (!target) return prev;
      
      // Calculate bearing to target and move perpendicular left
      const bearing = calculateBearing(prev.lat, prev.lng, target.lat, target.lng);
      const leftBearing = bearing - 90; // 90 degrees left of target
      const bearingRad = (leftBearing * Math.PI) / 180;
      
      const newPos = {
        lat: prev.lat + step * Math.cos(bearingRad),
        lng: prev.lng + step * Math.sin(bearingRad)
      };
      
      updateMockPosition(newPos.lat, newPos.lng);
      const dist = arService.calculateDistance(newPos.lat, newPos.lng, target.lat, target.lng);
      setDistance(`${dist}m`);
      setDestination(prevDest => prevDest ? { ...prevDest, distance: dist } : { name: t('navigation.destination'), distance: dist });
      setTimeout(() => updateDirectionToTarget(), 100);
      if (isHapticEnabled) haptic.mediumImpact();
      return newPos;
    });
  };

  const moveRight = () => {
    const step = 0.00002; // ~2 meters
    setMockUserPos(prev => {
      const target = targetLocationRef.current;
      if (!target) return prev;
      
      // Calculate bearing to target and move perpendicular right
      const bearing = calculateBearing(prev.lat, prev.lng, target.lat, target.lng);
      const rightBearing = bearing + 90; // 90 degrees right of target
      const bearingRad = (rightBearing * Math.PI) / 180;
      
      const newPos = {
        lat: prev.lat + step * Math.cos(bearingRad),
        lng: prev.lng + step * Math.sin(bearingRad)
      };
      
      updateMockPosition(newPos.lat, newPos.lng);
      const dist = arService.calculateDistance(newPos.lat, newPos.lng, target.lat, target.lng);
      setDistance(`${dist}m`);
      setDestination(prevDest => prevDest ? { ...prevDest, distance: dist } : { name: t('navigation.destination'), distance: dist });
      setTimeout(() => updateDirectionToTarget(), 100);
      if (isHapticEnabled) haptic.mediumImpact();
      return newPos;
    });
  };

  // Search functionality
  const handleSearch = useCallback(async (query: string) => {
    setSearchQuery(query);
    if (query.length < 2) {
      setSearchResults([]);
      return;
    }
    
    // Search through POIs
    const results = pois.filter(poi => 
      poi.nameAr?.includes(query) || 
      poi.name?.toLowerCase().includes(query.toLowerCase()) ||
      poi.category?.includes(query)
    );
    setSearchResults(results);
  }, [pois]);

  // Select search result
  const selectSearchResult = (poi: any) => {
    selectPoiForAR(poi);
    setShowSearch(false);
    setSearchQuery('');
    setSearchResults([]);
  };

  // Effect to recalculate distance when target changes
  useEffect(() => {
    // Wait a bit for mock location to be ready, then calculate distance
    const timer = setTimeout(() => {
      const position = getLastPosition();
      const target = targetLocationRef.current;
      if (position && target) {
        const userLat = position.coords.latitude;
        const userLng = position.coords.longitude;
        const dist = arService.calculateDistance(userLat, userLng, target.lat, target.lng);
        console.log('AR: Distance calculated:', dist, 'm', 'to target:', target);
        setDistance(`${dist}m`);
      } else {
        console.log('AR: Waiting...', { position: !!position, targetLat: target?.lat, targetLng: target?.lng });
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [selectedPoi?.id, destination?.name]);

  // Effect to recalculate distance periodically
  useEffect(() => {
    const recalcDistance = () => {
      const position = getLastPosition();
      if (!position) {
        console.log('AR: No position available yet');
        return;
      }

      const userLat = position.coords.latitude;
      const userLng = position.coords.longitude;
      
      const target = targetLocationRef.current;
      
      if (target) {
        const dist = arService.calculateDistance(userLat, userLng, target.lat, target.lng);
        setDistance(`${dist}m`);
        setDestination(prev => prev ? { ...prev, distance: dist, name: prev.name } : { name: t('navigation.destination'), distance: dist });
      }
    };

    // Wait 1 second before first calculation to ensure mock location is ready
    const initialTimer = setTimeout(recalcDistance, 1000);
    
    // Also set up a timer to recalculate every 2 seconds (silent - no logging)
    const interval = setInterval(recalcDistance, 2000);
    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, []); // Run once on mount

  // Toggle voice
  const toggleVoice = () => {
    setIsVoiceEnabled(!isVoiceEnabled);
    voiceGuidance.setMuted(!isVoiceEnabled);
  };

  // Toggle haptic
  const toggleHaptic = () => {
    setIsHapticEnabled(!isHapticEnabled);
  };

  // Exit AR
  const exitAR = () => {
    Alert.alert(
      t('ar.exitAR'),
      '',
      [
        { text: t('profile.cancel'), style: 'cancel' },
        {
          text: t('profile.save'),
          onPress: () => {
            arService.stopAR();
            voiceGuidance.stopSpeaking();
            navigation.goBack();
          },
        },
      ]
    );
  };

  // Get 3D direction info
  const getCurrentDirection3D = () => DIRECTION_3D[currentDirection] || DIRECTION_3D.forward;

  // Calculate arrow style based on device orientation (3D effect)
  const getArrow3DStyle = () => {
    const { pitch, roll } = deviceOrientation;
    
    // Create 3D perspective effect
    const perspective = isVerticalMode ? 
      { rotateX: `${pitch * 0.5}deg`, rotateY: `${roll * 0.3}deg` } :
      { rotateX: '0deg', rotateY: '0deg' };
    
    return perspective;
  };

  // Interpolate rotation
  const rotation = arrowRotation.interpolate({
    inputRange: [-180, 180],
    outputRange: ['-180deg', '180deg'],
  });

  if (hasPermission === null) {
    return (
      <View style={s.loading}>
        <Text style={s.loadingText}>{t('ar.enableCamera')}</Text>
      </View>
    );
  }

  if (hasPermission === false) {
    return (
      <View style={s.loading}>
        <Text style={s.loadingText}>{t('ar.cameraPermission')}</Text>
        <TouchableOpacity style={s.button} onPress={checkPermissions}>
          <Text style={s.buttonText}>{t('navigation.openSettings')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Get direction text and icon for the current direction
  const getDirectionText = () => {
    const map: Record<string, { text: string; icon: string }> = {
      forward: { text: lang === 'ar' ? 'أكمل مباشرة' : 'Continue Straight', icon: 'arrow-up' },
      slightRight: { text: lang === 'ar' ? 'انعطف يميناً قليلاً' : 'Slight Right', icon: 'arrow-up' },
      right: { text: lang === 'ar' ? 'اتجه يميناً' : 'Turn Right', icon: 'return-down-forward' },
      sharpRight: { text: lang === 'ar' ? 'دور يميناً بقوة' : 'Sharp Right', icon: 'return-down-forward' },
      slightLeft: { text: lang === 'ar' ? 'انعطف يساراً قليلاً' : 'Slight Left', icon: 'arrow-up' },
      left: { text: lang === 'ar' ? 'اتجه يساراً' : 'Turn Left', icon: 'return-down-back' },
      sharpLeft: { text: lang === 'ar' ? 'دور يساراً بقوة' : 'Sharp Left', icon: 'return-down-back' },
      uTurn: { text: lang === 'ar' ? 'استدر للخلف' : 'U-Turn', icon: 'refresh' },
    };
    return map[currentDirection as string] || map.forward;
  };

  // Get next turn info
  const getNextTurnText = () => {
    const map: Record<string, string> = {
      forward: lang === 'ar' ? 'مباشرة' : 'Straight',
      right: lang === 'ar' ? 'يمين' : 'Right',
      left: lang === 'ar' ? 'يسار' : 'Left',
      slightRight: lang === 'ar' ? 'يمين قليلاً' : 'Slight Right',
      slightLeft: lang === 'ar' ? 'يسار قليلاً' : 'Slight Left',
      sharpRight: lang === 'ar' ? 'يمين حاد' : 'Sharp Right',
      sharpLeft: lang === 'ar' ? 'يسار حاد' : 'Sharp Left',
      uTurn: lang === 'ar' ? 'استدارة' : 'U-Turn',
    };
    return map[currentDirection as string] || map.forward;
  };

  // Estimate walking time (avg 1.2m/s)
  const getEstimatedTime = () => {
    const numDist = destination?.distance || 0;
    const mins = Math.max(1, Math.round(numDist / 72));
    return `${mins} ${lang === 'ar' ? 'دقيقة' : 'min'}`;
  };

  const dirInfo = getDirectionText();

  return (
    <View style={s.container} {...panResponder.panHandlers}>
      {/* Camera View */}
      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        facing="back"
      />

      {/* ═══ TOP: Direction Card ═══ */}
      <View style={[s.topCard, { paddingTop: insets.top + 8 }]}>  
        <View style={s.topCardInner}>
          <View style={s.topCardArrow}>
            <Ionicons name={dirInfo.icon as any} size={28} color="#00E676" />
          </View>
          <View style={s.topCardInfo}>
            <Text style={s.topCardTitle}>{dirInfo.text}</Text>
            <Text style={s.topCardDistance}>{distance}</Text>
            <Text style={s.topCardDest}>
              {lang === 'ar' ? 'باتجاه' : 'Towards'} {destination?.name || t('navigation.destination')}
            </Text>
          </View>
        </View>
      </View>

      {/* ═══ LEFT: Sidebar Tools ═══ */}
      <View style={[s.leftSidebar, { top: insets.top + 120 }]}>  
        <TouchableOpacity style={s.sidebarBtn} onPress={() => setShowSearch(true)}>
          <MaterialCommunityIcons name="compass-outline" size={22} color="#fff" />
          <Text style={s.sidebarLabel}>{lang === 'ar' ? 'بوصلة' : 'Compass'}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.sidebarBtn} onPress={toggleVoice}>
          <Ionicons name={isVoiceEnabled ? 'volume-high' : 'volume-mute'} size={22} color="#fff" />
          <Text style={s.sidebarLabel}>{lang === 'ar' ? 'الصوت' : 'Sound'}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.sidebarBtn} onPress={() => setShowPoiSelector(true)}>
          <MaterialCommunityIcons name="map-outline" size={22} color="#fff" />
          <Text style={s.sidebarLabel}>{lang === 'ar' ? 'خريطة' : 'Map'}</Text>
        </TouchableOpacity>
      </View>

      {/* ═══ RIGHT: Floor Indicator ═══ */}
      <View style={[s.rightSidebar, { top: insets.top + 140 }]}>
        <View style={s.floorItem}>
          <Text style={s.floorNum}>2</Text>
          <Text style={s.floorLabel}>{lang === 'ar' ? 'علوي' : 'Upper'}</Text>
        </View>
        <View style={[s.floorItem, s.floorItemActive]}>
          <Text style={[s.floorNum, s.floorNumActive]}>1</Text>
          <Text style={[s.floorLabel, s.floorLabelActive]}>{lang === 'ar' ? 'أرضي' : 'Ground'}</Text>
        </View>
        <View style={s.floorItem}>
          <Text style={s.floorNum}>B1</Text>
          <Text style={s.floorLabel}>{lang === 'ar' ? 'سفلي' : 'Lower'}</Text>
        </View>
      </View>

      {/* ═══ CENTER: AR Green Marker on Ground ═══ */}
      {destination && (
        <View style={s.arCenterMarker} pointerEvents="none">
          <Animated.View style={[s.markerPulseOuter, { transform: [{ scale: pulseAnim }] }]} />
          <View style={s.markerGreenDot}>
            <Ionicons name="location" size={24} color="#fff" />
          </View>
          <View style={s.markerDistancePill}>
            <Text style={s.markerDistanceText}>{distance}</Text>
          </View>
        </View>
      )}

      {/* ═══ AR Markers Overlay ═══ */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {markers.map((marker) => (
          <Animated.View
            key={marker.point.id}
            style={[
              s.marker,
              {
                left: marker.screenPosition.x - 30,
                top: marker.screenPosition.y - 50,
                transform: [{ scale: marker.scale }],
                opacity: marker.opacity,
              },
            ]}
          >
            <View style={[s.markerIcon, { backgroundColor: marker.point.color }]}>
              {isEmoji(marker.point.icon) ? (
                <Text style={{ fontSize: 16 }}>{marker.point.icon}</Text>
              ) : (
                <Ionicons name={getValidIcon(marker.point.icon) as any} size={18} color="#fff" />
              )}
            </View>
            <View style={s.markerLabel}>
              <Text style={s.markerText}>{isRTL ? marker.point.nameAr : marker.point.name}</Text>
              <Text style={s.markerDistLabel}>{Math.round(marker.screenPosition.distance)}m</Text>
            </View>
          </Animated.View>
        ))}
      </View>

      {/* ═══ BOTTOM: Navigation Panel ═══ */}
      <View style={[s.bottomPanel, { paddingBottom: insets.bottom + 8 }]}>
        {/* Navigation Info Row */}
        <View style={s.navInfoRow}>
          {/* Left: Destination */}
          <View style={s.navInfoLeft}>
            <View style={s.navDestIcon}>
              <Ionicons name="navigate" size={18} color="#00E676" />
            </View>
            <View>
              <Text style={s.navDestName} numberOfLines={1}>
                {lang === 'ar' ? 'إلى' : 'To'} {destination?.name || t('navigation.destination')}
              </Text>
              <Text style={s.navDestMeta}>{distance}  ·  {getEstimatedTime()}</Text>
            </View>
          </View>
          {/* Right: Next Turn */}
          <View style={s.navInfoRight}>
            <Text style={s.nextTurnLabel}>{lang === 'ar' ? 'المنعطف التالي' : 'Next Turn'}</Text>
            <View style={s.nextTurnRow}>
              <View style={s.nextTurnIconWrap}>
                <Ionicons name={dirInfo.icon as any} size={22} color="#fff" />
              </View>
              <Text style={s.nextTurnText}>{getNextTurnText()}</Text>
            </View>
          </View>
        </View>

        {/* Controls Row */}
        <View style={s.controlsRow}>
          <TouchableOpacity style={s.ctrlBtn} onPress={exitAR}>
            <Ionicons name="close-circle-outline" size={22} color="#fff" />
          </TouchableOpacity>
          <TouchableOpacity style={s.ctrlBtn} onPress={() => setShowSearch(true)}>
            <Ionicons name="search" size={22} color="#fff" />
          </TouchableOpacity>
          <TouchableOpacity style={s.ctrlBtn} onPress={toggleVoice}>
            <Ionicons name={isVoiceEnabled ? 'volume-high' : 'volume-mute'} size={22} color="#fff" />
          </TouchableOpacity>
          <TouchableOpacity style={s.ctrlBtn} onPress={toggleHaptic}>
            <MaterialCommunityIcons name={isHapticEnabled ? 'vibrate' : 'vibrate-off'} size={22} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>

      {/* ═══ Joystick Controls - Bottom Right ═══ */}
      <View style={s.joystickContainer}>
        <View style={s.joystickRow}>
          <TouchableOpacity style={s.joystickBtn} onPress={moveForward}>
            <Ionicons name="arrow-up" size={18} color="#fff" />
          </TouchableOpacity>
        </View>
        <View style={s.joystickRow}>
          <TouchableOpacity style={s.joystickBtn} onPress={moveLeft}>
            <Ionicons name="arrow-back" size={18} color="#fff" />
          </TouchableOpacity>
          <TouchableOpacity style={[s.joystickBtn, s.joystickCenter]}>
            <View style={s.joystickDot} />
          </TouchableOpacity>
          <TouchableOpacity style={s.joystickBtn} onPress={moveRight}>
            <Ionicons name="arrow-forward" size={18} color="#fff" />
          </TouchableOpacity>
        </View>
        <View style={s.joystickRow}>
          <TouchableOpacity style={s.joystickBtn} onPress={moveBackward}>
            <Ionicons name="arrow-down" size={18} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>

      {/* ═══ POI Selector Modal ═══ */}
      {showPoiSelector && (
        <View style={s.poiSelectorOverlay}>
          <View style={s.poiSelector}>
            <View style={s.poiSelectorHeader}>
              <Text style={s.poiSelectorTitle}>{lang === 'ar' ? 'اختر وجهة' : 'Choose Destination'}</Text>
              <TouchableOpacity onPress={() => setShowPoiSelector(false)}>
                <Ionicons name="close" size={28} color="#00E676" />
              </TouchableOpacity>
            </View>
            {loadingPois ? (
              <View style={s.loadingPois}>
                <ActivityIndicator size="large" color="#00E676" />
                <Text style={s.loadingPoisText}>{lang === 'ar' ? 'جاري تحميل المواقع...' : 'Loading locations...'}</Text>
              </View>
            ) : (
              <ScrollView style={s.poiList}>
                {pois.map((poi) => (
                  <TouchableOpacity
                    key={poi.id}
                    style={[s.poiItem, selectedPoi?.id === poi.id && s.poiItemSelected]}
                    onPress={() => selectPoiForAR(poi)}
                  >
                    <View style={[s.poiIcon, { backgroundColor: poi.color }]}>
                      {isEmoji(poi.icon) ? (
                        <Text style={{ fontSize: 16 }}>{poi.icon}</Text>
                      ) : (
                        <Ionicons name={getValidIcon(poi.icon) as any} size={20} color="#fff" />
                      )}
                    </View>
                    <View style={s.poiInfo}>
                      <Text style={s.poiName}>{poi.nameAr}</Text>
                      <Text style={s.poiNameEn}>{poi.name}</Text>
                    </View>
                    <Ionicons
                      name={selectedPoi?.id === poi.id ? 'checkmark-circle' : 'chevron-forward'}
                      size={24}
                      color={selectedPoi?.id === poi.id ? '#00E676' : '#555'}
                    />
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      )}

      {/* ═══ Search Overlay ═══ */}
      {showSearch && (
        <View style={[s.searchOverlay, { paddingTop: insets.top + 10 }]}>
          <View style={s.searchContainer}>
            <Ionicons name="search" size={20} color="#888" />
            <TextInput
              style={s.searchInput}
              placeholder={lang === 'ar' ? 'ابحث عن موقع...' : 'Search for location...'}
              placeholderTextColor="#666"
              value={searchQuery}
              onChangeText={handleSearch}
              autoFocus
            />
            <TouchableOpacity onPress={() => setShowSearch(false)}>
              <Ionicons name="close" size={20} color="#888" />
            </TouchableOpacity>
          </View>
          {searchResults.length > 0 && (
            <ScrollView style={s.searchResults}>
              {searchResults.map(poi => (
                <TouchableOpacity key={poi.id} style={s.searchResultItem} onPress={() => selectSearchResult(poi)}>
                  {isEmoji(poi.icon) ? (
                    <Text style={{ fontSize: 18 }}>{poi.icon || '📍'}</Text>
                  ) : (
                    <Ionicons name={getValidIcon(poi.icon || 'location') as any} size={20} color="#00E676" />
                  )}
                  <View style={s.searchResultInfo}>
                    <Text style={s.searchResultName}>{poi.nameAr}</Text>
                    <Text style={s.searchResultDistance}>{poi.distance ? `${Math.round(poi.distance)}m` : ''}</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  loading: { flex: 1, backgroundColor: '#0a1a10', justifyContent: 'center', alignItems: 'center', padding: 20 },
  loadingText: { color: '#ccc', fontSize: 18, textAlign: 'center', marginBottom: 20 },
  button: { backgroundColor: '#00E676', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12 },
  buttonText: { color: '#0a1a10', fontSize: 16, fontWeight: '700' },

  // ═══ TOP CARD ═══
  topCard: {
    position: 'absolute', top: 0, left: 16, right: 16, zIndex: 60,
    backgroundColor: 'rgba(10,26,16,0.88)',
    borderRadius: 20, paddingBottom: 14, paddingHorizontal: 16,
    borderWidth: 1, borderColor: 'rgba(0,230,118,0.25)',
  },
  topCardInner: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  topCardArrow: {
    width: 48, height: 48, borderRadius: 24,
    backgroundColor: 'rgba(0,230,118,0.18)', justifyContent: 'center', alignItems: 'center',
  },
  topCardInfo: { flex: 1 },
  topCardTitle: { color: '#fff', fontSize: 17, fontWeight: '700' },
  topCardDistance: { color: '#00E676', fontSize: 26, fontWeight: '800', marginTop: 2 },
  topCardDest: { color: 'rgba(255,255,255,0.6)', fontSize: 13, marginTop: 2 },

  // ═══ LEFT SIDEBAR ═══
  leftSidebar: { position: 'absolute', left: 12, zIndex: 50, gap: 16 },
  sidebarBtn: {
    width: 52, height: 52, borderRadius: 26,
    backgroundColor: 'rgba(10,26,16,0.75)', justifyContent: 'center', alignItems: 'center',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)',
  },
  sidebarLabel: { color: 'rgba(255,255,255,0.5)', fontSize: 8, marginTop: 2, textAlign: 'center' },

  // ═══ RIGHT SIDEBAR (Floors) ═══
  rightSidebar: { position: 'absolute', right: 12, zIndex: 50, gap: 4 },
  floorItem: {
    width: 56, paddingVertical: 8, borderRadius: 12,
    backgroundColor: 'rgba(10,26,16,0.65)', alignItems: 'center',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)',
  },
  floorItemActive: { backgroundColor: 'rgba(0,230,118,0.2)', borderColor: '#00E676' },
  floorNum: { color: 'rgba(255,255,255,0.5)', fontSize: 16, fontWeight: '700' },
  floorNumActive: { color: '#00E676' },
  floorLabel: { color: 'rgba(255,255,255,0.35)', fontSize: 9, marginTop: 2 },
  floorLabelActive: { color: '#00E676' },

  // ═══ CENTER AR MARKER ═══
  arCenterMarker: {
    position: 'absolute', top: '55%', alignSelf: 'center', alignItems: 'center', zIndex: 30,
  },
  markerPulseOuter: {
    position: 'absolute', width: 80, height: 80, borderRadius: 40,
    borderWidth: 2, borderColor: 'rgba(0,230,118,0.35)',
  },
  markerGreenDot: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: '#00E676', justifyContent: 'center', alignItems: 'center',
    shadowColor: '#00E676', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.7, shadowRadius: 16, elevation: 10,
  },
  markerDistancePill: {
    marginTop: 8, backgroundColor: 'rgba(0,230,118,0.9)',
    paddingHorizontal: 14, paddingVertical: 4, borderRadius: 12,
  },
  markerDistanceText: { color: '#0a1a10', fontSize: 14, fontWeight: '800' },

  // ═══ AR MARKERS ═══
  marker: { position: 'absolute', alignItems: 'center', width: 70 },
  markerIcon: {
    width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.4, shadowRadius: 4, elevation: 5,
  },
  markerLabel: {
    backgroundColor: 'rgba(10,26,16,0.85)', paddingHorizontal: 6, paddingVertical: 3, borderRadius: 6, marginTop: 4,
  },
  markerText: { color: '#fff', fontSize: 10, fontWeight: '600', textAlign: 'center' },
  markerDistLabel: { color: '#00E676', fontSize: 9, textAlign: 'center' },

  // ═══ BOTTOM PANEL ═══
  bottomPanel: {
    position: 'absolute', bottom: 0, left: 0, right: 0, zIndex: 60,
    backgroundColor: 'rgba(10,26,16,0.92)',
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingTop: 16, paddingHorizontal: 16,
    borderTopWidth: 1, borderColor: 'rgba(0,230,118,0.2)',
  },
  navInfoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  navInfoLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  navDestIcon: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: 'rgba(0,230,118,0.15)', justifyContent: 'center', alignItems: 'center',
  },
  navDestName: { color: '#fff', fontSize: 14, fontWeight: '600', maxWidth: 130 },
  navDestMeta: { color: 'rgba(255,255,255,0.5)', fontSize: 12, marginTop: 2 },
  navInfoRight: { alignItems: 'flex-end' },
  nextTurnLabel: { color: 'rgba(255,255,255,0.45)', fontSize: 11 },
  nextTurnRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  nextTurnIconWrap: {
    width: 34, height: 34, borderRadius: 10,
    backgroundColor: '#00E676', justifyContent: 'center', alignItems: 'center',
  },
  nextTurnText: { color: '#fff', fontSize: 18, fontWeight: '800' },
  controlsRow: { flexDirection: 'row', justifyContent: 'center', gap: 20, paddingTop: 10, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.08)' },
  ctrlBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.08)', justifyContent: 'center', alignItems: 'center',
  },

  // ═══ JOYSTICK ═══
  joystickContainer: {
    position: 'absolute', bottom: 170, right: 10, zIndex: 70,
    backgroundColor: 'rgba(10,26,16,0.8)', borderRadius: 16, padding: 6,
    borderWidth: 1, borderColor: 'rgba(0,230,118,0.2)',
  },
  joystickRow: { flexDirection: 'row', gap: 4, justifyContent: 'center' },
  joystickBtn: {
    width: 30, height: 30, borderRadius: 15,
    backgroundColor: 'rgba(0,230,118,0.3)', justifyContent: 'center', alignItems: 'center',
  },
  joystickCenter: { backgroundColor: 'rgba(0,230,118,0.1)' },
  joystickDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#00E676' },

  // ═══ POI SELECTOR ═══
  poiSelectorOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end', zIndex: 100 },
  poiSelector: { backgroundColor: '#0f2218', borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '70%' },
  poiSelectorHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: 20, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  poiSelectorTitle: { fontSize: 18, fontWeight: 'bold', color: '#00E676' },
  loadingPois: { padding: 40, alignItems: 'center' },
  loadingPoisText: { marginTop: 12, fontSize: 14, color: '#888' },
  poiList: { padding: 16 },
  poiItem: {
    flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.05)', marginBottom: 8,
  },
  poiItemSelected: { backgroundColor: 'rgba(0,230,118,0.12)', borderWidth: 1, borderColor: '#00E676' },
  poiIcon: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  poiInfo: { flex: 1, marginLeft: 12 },
  poiName: { fontSize: 15, fontWeight: 'bold', color: '#fff' },
  poiNameEn: { fontSize: 12, color: 'rgba(255,255,255,0.5)', marginTop: 2 },

  // ═══ SEARCH ═══
  searchOverlay: {
    position: 'absolute', top: 0, left: 0, right: 0,
    backgroundColor: 'rgba(10,26,16,0.95)', paddingHorizontal: 16, paddingBottom: 16, zIndex: 101,
  },
  searchContainer: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, gap: 8,
    borderWidth: 1, borderColor: 'rgba(0,230,118,0.2)',
  },
  searchInput: { flex: 1, fontSize: 16, color: '#fff', paddingVertical: 4 },
  searchResults: {
    maxHeight: 300, backgroundColor: 'rgba(15,34,24,0.95)', borderRadius: 14, marginTop: 8, paddingVertical: 8,
  },
  searchResultItem: { flexDirection: 'row', alignItems: 'center', padding: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)', gap: 12 },
  searchResultInfo: { flex: 1 },
  searchResultName: { fontSize: 15, fontWeight: '600', color: '#fff' },
  searchResultDistance: { fontSize: 12, color: 'rgba(255,255,255,0.5)', marginTop: 2 },
});
