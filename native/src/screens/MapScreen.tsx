/**
 * شاشة الخريطة مع الملاحة الداخلية
 * ================================
 * عرض المسار بدقة عالية مع النقاط الوسطية (via points)
 */

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  View,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  Text,
  ScrollView,
  ActivityIndicator,
  Alert,
  DeviceEventEmitter,
} from 'react-native';
import MapView, { Polyline, Marker, PROVIDER_GOOGLE, Region } from 'react-native-maps';
import * as Location from 'expo-location';
import { MaterialIcons, Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../App';
import {
  calculateRoute,
  RouteResult,
  RouteStep,
  coordsToMapPoints,
  formatDistance,
  formatTime,
  getStepIcon,
  getRouteGradient,
} from '../services/routing';
import { updateMockPosition, getLastPosition, calculateBearing } from '../services/locationTracking';
import * as voiceGuidance from '../services/voiceGuidance';
import * as haptic from '../services/haptic';

const { width, height } = Dimensions.get('window');

// إحداثيات الكعبة المركزية
const KAABA_COORDS = {
  latitude: 21.422487,
  longitude: 39.826206,
};

// الوجهات الممكنة - names will be translated dynamically
const DESTINATIONS = (t: any) => [
  { id: 'KAABA', name: t('map.kaaba'), lat: 21.422487, lng: 39.826206 },
  { id: 'SAFA', name: t('map.safa'), lat: 21.423678, lng: 39.826537 },
  { id: 'MARWA', name: t('map.marwa'), lat: 21.425969, lng: 39.826519 },
  { id: 'MATAF_N', name: t('map.matafNorth'), lat: 21.423000, lng: 39.826200 },
  { id: 'MATAF_S', name: t('map.matafSouth'), lat: 21.422000, lng: 39.826200 },
  { id: 'GATE_01_ABDULAZIZ', name: t('map.gateAbdulaziz'), lat: 21.420118, lng: 39.823973 },
  { id: 'GATE_79_FAHD', name: t('map.gateFahd'), lat: 21.422928, lng: 39.822591 },
];

type Nav = NativeStackNavigationProp<RootStackParamList>;

export default function MapScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<Nav>();
  const mapRef = useRef<MapView>(null);
  
  // State
  const destinations = DESTINATIONS(t);
  const [userLocation, setUserLocation] = useState<Location.LocationObjectCoords | null>(null);
  const [route, setRoute] = useState<RouteResult | null>(null);
  const [selectedDestination, setSelectedDestination] = useState(destinations[0]);
  const [loading, setLoading] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [accessibleMode, setAccessibleMode] = useState(false);
  const [mockUserPos, setMockUserPos] = useState<{ lat: number; lng: number }>({ lat: 21.4225, lng: 39.8262 });
  const [isVoiceEnabled, setIsVoiceEnabled] = useState(true);
  const [isHapticEnabled, setIsHapticEnabled] = useState(true);
  const [mockDistance, setMockDistance] = useState<number | null>(null);
  const lastSpokenDir = useRef<string>('');
  const lastSpokenAt = useRef<number>(0);

  // Update selected destination when language changes
  useEffect(() => {
    const currentDest = destinations.find(d => d.id === selectedDestination.id);
    if (currentDest) {
      setSelectedDestination(currentDest);
    }
  }, [i18n.language]);

  // Initialize voice guidance
  useEffect(() => {
    voiceGuidance.initVoiceGuidance(i18n.language === 'ar' ? 'ar' : 'en');
    updateMockPosition(21.4225, 39.8262);
    return () => { voiceGuidance.stopSpeaking(); };
  }, []);

  // Distance helper
  const calcDist = (lat1: number, lng1: number, lat2: number, lng2: number) => {
    const R = 6371000, toRad = (d: number) => (d * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1), dLng = toRad(lng2 - lng1);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  };

  // Direction info for voice guidance
  const getDirectionLabel = (angle: number) => {
    const a = ((angle % 360) + 360) % 360;
    const isAr = i18n.language === 'ar';
    if (a < 22.5 || a >= 337.5) return isAr ? '\u0633\u0650\u0631 \u0644\u0644\u0623\u0645\u0627\u0645' : 'Go straight';
    if (a < 67.5)               return isAr ? '\u064a\u0645\u064a\u0646 \u0642\u0644\u064a\u0644\u0627\u064b' : 'Slight right';
    if (a < 112.5)              return isAr ? '\u0627\u062a\u062c\u0647 \u064a\u0645\u064a\u0646\u0627\u064b' : 'Turn right';
    if (a < 157.5)              return isAr ? '\u064a\u0645\u064a\u0646 \u062d\u0627\u062f' : 'Sharp right';
    if (a < 202.5)              return isAr ? '\u0627\u0633\u062a\u062f\u0650\u0631 \u0644\u0644\u062e\u0644\u0641' : 'U-turn';
    if (a < 247.5)              return isAr ? '\u064a\u0633\u0627\u0631 \u062d\u0627\u062f' : 'Sharp left';
    if (a < 292.5)              return isAr ? '\u0627\u062a\u062c\u0647 \u064a\u0633\u0627\u0631\u0627\u064b' : 'Turn left';
    return isAr ? '\u064a\u0633\u0627\u0631 \u0642\u0644\u064a\u0644\u0627\u064b' : 'Slight left';
  };

  // Update after mock movement
  const onMockMove = useCallback((newPos: { lat: number; lng: number }) => {
    const dest = selectedDestination;
    const dist = calcDist(newPos.lat, newPos.lng, dest.lat, dest.lng);
    setMockDistance(dist);

    // Calculate direction
    const bear = calculateBearing(newPos.lat, newPos.lng, dest.lat, dest.lng);
    const dirLabel = getDirectionLabel(bear);

    // Voice guidance with cooldown
    if (isVoiceEnabled) {
      const now = Date.now();
      if (lastSpokenDir.current !== dirLabel && now - lastSpokenAt.current > 4000) {
        voiceGuidance.speak(dirLabel, 'normal');
        lastSpokenDir.current = dirLabel;
        lastSpokenAt.current = now;
      }
    }

    // Haptic
    if (isHapticEnabled) haptic.lightImpact();

    // Arrival
    if (dist <= 5) {
      const msg = i18n.language === 'ar' ? '\u0644\u0642\u062f \u0648\u0635\u0644\u062a \u0625\u0644\u0649 \u0648\u062c\u0647\u062a\u0643' : 'You have reached your destination';
      voiceGuidance.speak(msg, 'urgent');
      haptic.destinationReached();
    }
  }, [selectedDestination, isVoiceEnabled, isHapticEnabled, i18n.language]);

  // الحصول على موقع المستخدم
  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Location permission is required for navigation');
        return;
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.BestForNavigation,
      });
      setUserLocation(location.coords);

      // متابعة التحديثات
      Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.BestForNavigation,
          timeInterval: 1000,
          distanceInterval: 1,
        },
        (location) => {
          setUserLocation(location.coords);
        }
      );
    })();
  }, []);

  // حساب المسار
  const calculateRouteToDestination = useCallback(async () => {
    if (!userLocation) {
      Alert.alert('Error', 'User location not available');
      return;
    }

    setLoading(true);
    try {
      const result = await calculateRoute({
        from_lat: userLocation.latitude,
        from_lng: userLocation.longitude,
        from_floor: 0, // TODO: Detect actual floor
        to_node_id: selectedDestination.id,
        accessible: accessibleMode,
      });

      if (result.found) {
        setRoute(result);
        setCurrentStep(0);
        
        // تكبير الخريطة لتشمل المسار
        if (result.coords.length > 0 && mapRef.current) {
          const points = coordsToMapPoints(result.coords);
          mapRef.current.fitToCoordinates(points, {
            edgePadding: { top: 100, right: 50, bottom: 200, left: 50 },
            animated: true,
          });
        }
      } else {
        Alert.alert('No Route', result.error || 'Could not find a route to destination');
      }
    } catch (error) {
      console.error('Route calculation error:', error);
      Alert.alert('Error', 'Failed to calculate route');
    } finally {
      setLoading(false);
    }
  }, [userLocation, selectedDestination, accessibleMode]);

  // الانتقال للخطوة التالية
  const nextStep = useCallback(() => {
    if (route && currentStep < route.steps.length - 1) {
      setCurrentStep(currentStep + 1);
    }
  }, [route, currentStep]);

  // الانتقال للخطوة السابقة
  const prevStep = useCallback(() => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  }, [currentStep]);

  // تكبير على موقع المستخدم
  const centerOnUser = useCallback(() => {
    if (userLocation && mapRef.current) {
      mapRef.current.animateToRegion({
        latitude: userLocation.latitude,
        longitude: userLocation.longitude,
        latitudeDelta: 0.001,
        longitudeDelta: 0.001,
      });
    }
  }, [userLocation]);

  // Movement simulation for mock location - bearing-aware
  const moveForward = () => {
    const step = 0.00003; // ~3m toward target
    setMockUserPos(prev => {
      const bear = calculateBearing(prev.lat, prev.lng, selectedDestination.lat, selectedDestination.lng);
      const rad = (bear * Math.PI) / 180;
      const newPos = { lat: prev.lat + step * Math.cos(rad), lng: prev.lng + step * Math.sin(rad) };
      updateMockPosition(newPos.lat, newPos.lng);
      onMockMove(newPos);
      if (mapRef.current) {
        mapRef.current.animateToRegion({ latitude: newPos.lat, longitude: newPos.lng, latitudeDelta: 0.002, longitudeDelta: 0.002 });
      }
      return newPos;
    });
  };

  const moveBackward = () => {
    const step = 0.00003;
    setMockUserPos(prev => {
      const bear = calculateBearing(prev.lat, prev.lng, selectedDestination.lat, selectedDestination.lng) + 180;
      const rad = (bear * Math.PI) / 180;
      const newPos = { lat: prev.lat + step * Math.cos(rad), lng: prev.lng + step * Math.sin(rad) };
      updateMockPosition(newPos.lat, newPos.lng);
      onMockMove(newPos);
      if (mapRef.current) {
        mapRef.current.animateToRegion({ latitude: newPos.lat, longitude: newPos.lng, latitudeDelta: 0.002, longitudeDelta: 0.002 });
      }
      return newPos;
    });
  };

  const moveLeft = () => {
    const step = 0.00003;
    setMockUserPos(prev => {
      const bear = calculateBearing(prev.lat, prev.lng, selectedDestination.lat, selectedDestination.lng) - 90;
      const rad = (bear * Math.PI) / 180;
      const newPos = { lat: prev.lat + step * Math.cos(rad), lng: prev.lng + step * Math.sin(rad) };
      updateMockPosition(newPos.lat, newPos.lng);
      onMockMove(newPos);
      if (mapRef.current) {
        mapRef.current.animateToRegion({ latitude: newPos.lat, longitude: newPos.lng, latitudeDelta: 0.002, longitudeDelta: 0.002 });
      }
      return newPos;
    });
  };

  const moveRight = () => {
    const step = 0.00003;
    setMockUserPos(prev => {
      const bear = calculateBearing(prev.lat, prev.lng, selectedDestination.lat, selectedDestination.lng) + 90;
      const rad = (bear * Math.PI) / 180;
      const newPos = { lat: prev.lat + step * Math.cos(rad), lng: prev.lng + step * Math.sin(rad) };
      updateMockPosition(newPos.lat, newPos.lng);
      onMockMove(newPos);
      if (mapRef.current) {
        mapRef.current.animateToRegion({ latitude: newPos.lat, longitude: newPos.lng, latitudeDelta: 0.002, longitudeDelta: 0.002 });
      }
      return newPos;
    });
  };

  // تحضير نقاط المسار للرسم
  const routePoints = route ? coordsToMapPoints(route.coords) : [];
  
  // تقسيم المسار إلى أجزاء متدرجة الألوان
  const routeSegments = React.useMemo(() => {
    if (routePoints.length < 2) return [];
    
    const segments = [];
    const totalPoints = routePoints.length;
    
    for (let i = 0; i < totalPoints - 1; i++) {
      const progress = i / (totalPoints - 1);
      segments.push({
        coordinates: [routePoints[i], routePoints[i + 1]],
        color: getRouteGradient(progress),
        strokeWidth: 5,
      });
    }
    return segments;
  }, [routePoints]);

  return (
    <View style={styles.container}>
      {/* الخريطة */}
      <MapView
        ref={mapRef}
        style={styles.map}
        provider={PROVIDER_GOOGLE}
        initialRegion={{
          latitude: KAABA_COORDS.latitude,
          longitude: KAABA_COORDS.longitude,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        }}
        showsUserLocation={true}
        showsMyLocationButton={false}
        followsUserLocation={false}
      >
        {/* المسار - مقسم لأجزاء متدرجة */}
        {routeSegments.map((segment, index) => (
          <Polyline
            key={`segment-${index}`}
            coordinates={segment.coordinates}
            strokeColor={segment.color}
            strokeWidth={segment.strokeWidth}
            lineCap="round"
            lineJoin="round"
          />
        ))}

        {/* الوجهة */}
        {route?.coords && route.coords.length > 0 && (
          <Marker
            coordinate={routePoints[routePoints.length - 1]}
            title={selectedDestination.name}
          >
            <View style={styles.destinationMarker}>
              <Ionicons name="location" size={30} color="#EF4444" />
            </View>
          </Marker>
        )}

        {/* النقاط الوسطية (via points) */}
        {route?.coords.map((coord, index) => {
          if (index === 0 || index === route.coords.length - 1) return null;
          const [lng, lat] = coord;
          return (
            <Marker
              key={`via-${index}`}
              coordinate={{ latitude: lat, longitude: lng }}
              anchor={{ x: 0.5, y: 0.5 }}
            >
              <View style={styles.viaPoint} />
            </Marker>
          );
        })}
      </MapView>

      {/* شريط الوجهات */}
      <View style={styles.destinationsBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {destinations.map((dest: any) => (
            <TouchableOpacity
              key={dest.id}
              style={[
                styles.destinationButton,
                selectedDestination.id === dest.id && styles.destinationButtonActive,
              ]}
              onPress={() => setSelectedDestination(dest)}
            >
              <Text
                style={[
                  styles.destinationText,
                  selectedDestination.id === dest.id && styles.destinationTextActive,
                ]}
              >
                {dest.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* أزرار التحكم */}
      <View style={styles.controls}>
        <TouchableOpacity style={styles.controlButton} onPress={centerOnUser}>
          <MaterialIcons name="my-location" size={24} color="#3B82F6" />
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.controlButton, accessibleMode && styles.controlButtonActive]}
          onPress={() => setAccessibleMode(!accessibleMode)}
        >
          <MaterialIcons
            name="accessible"
            size={24}
            color={accessibleMode ? '#10B981' : '#6B7280'}
          />
        </TouchableOpacity>
      </View>

      {/* زر حساب المسار */}
      <TouchableOpacity
        style={styles.calculateButton}
        onPress={calculateRouteToDestination}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <>
            <MaterialIcons name="directions" size={24} color="#FFFFFF" />
            <Text style={styles.calculateButtonText}>{loading ? t('map.calculating') : t('map.calculateRoute')}</Text>
          </>
        )}
      </TouchableOpacity>

      {/* بطاقة الملاحة */}
      {route?.found && (
        <View style={styles.navigationCard}>
          {/* معلومات المسار */}
          <View style={styles.routeInfo}>
            <View style={styles.routeStat}>
              <MaterialIcons name="straighten" size={20} color="#3B82F6" />
              <Text style={styles.routeStatValue}>{formatDistance(route.total_dist_m)}</Text>
            </View>
            <View style={styles.routeStat}>
              <MaterialIcons name="schedule" size={20} color="#3B82F6" />
              <Text style={styles.routeStatValue}>{formatTime(route.total_time_s)}</Text>
            </View>
            <View style={styles.routeStat}>
              <Ionicons name="trending-up-outline" size={20} color="#3B82F6" />
              <Text style={styles.routeStatValue}>{route.floor_changes} {t('map.change')}</Text>
            </View>
          </View>

          {/* الخطوة الحالية */}
          {route.steps[currentStep] && (
            <View style={styles.currentStep}>
              <MaterialIcons
                name={getStepIcon(route.steps[currentStep].step_type) as any}
                size={32}
                color="#3B82F6"
              />
              <View style={styles.stepInfo}>
                <Text style={styles.stepInstruction}>
                  {route.steps[currentStep].instruction}
                </Text>
                <Text style={styles.stepDistance}>
                  {formatDistance(route.steps[currentStep].distance_m)} • {t('map.floor')} {route.steps[currentStep].floor}
                </Text>
              </View>
            </View>
          )}

          {/* زر الواقع المعزز */}
          <TouchableOpacity
            style={styles.arButton}
            onPress={() => {
              DeviceEventEmitter.emit('navigateToAR', {
                location: { lat: selectedDestination.lat, lng: selectedDestination.lng },
                name: selectedDestination.name,
              });
              navigation.navigate('AR', {
                targetLocation: { lat: selectedDestination.lat, lng: selectedDestination.lng },
                targetName: selectedDestination.name,
              });
            }}
          >
            <Ionicons name="camera" size={24} color="#FFFFFF" />
            <Text style={styles.arButtonText}>{t('map.arNavigation')}</Text>
          </TouchableOpacity>

          {/* أزرار التنقل بين الخطوات */}
          <View style={styles.stepControls}>
            <TouchableOpacity
              style={[styles.stepButton, currentStep === 0 && styles.stepButtonDisabled]}
              onPress={prevStep}
              disabled={currentStep === 0}
            >
              <MaterialIcons name="chevron-right" size={24} color={currentStep === 0 ? '#9CA3AF' : '#3B82F6'} />
            </TouchableOpacity>
            
            <Text style={styles.stepCounter}>
              {currentStep + 1} / {route.steps.length}
            </Text>
            
            <TouchableOpacity
              style={[
                styles.stepButton,
                currentStep === route.steps.length - 1 && styles.stepButtonDisabled,
              ]}
              onPress={nextStep}
              disabled={currentStep === route.steps.length - 1}
            >
              <MaterialIcons
                name="chevron-left"
                size={24}
                color={currentStep === route.steps.length - 1 ? '#9CA3AF' : '#3B82F6'}
              />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Mock Distance Badge */}
      {mockDistance !== null && (
        <View style={styles.mockDistBadge}>
          <Text style={styles.mockDistText}>{mockDistance}m</Text>
          <Text style={styles.mockDistLabel}>{i18n.language === 'ar' ? 'المسافة الوهمية' : 'Mock Distance'}</Text>
        </View>
      )}

      {/* Voice/Haptic Toggles */}
      <View style={styles.togglesContainer}>
        <TouchableOpacity
          style={[styles.toggleBtn, isVoiceEnabled && styles.toggleBtnActive]}
          onPress={() => { setIsVoiceEnabled(v => { voiceGuidance.setMuted(v); return !v; }); }}
        >
          <Ionicons name={isVoiceEnabled ? 'volume-high' : 'volume-mute'} size={20} color={isVoiceEnabled ? '#3B82F6' : '#9CA3AF'} />
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.toggleBtn, isHapticEnabled && styles.toggleBtnActive]}
          onPress={() => setIsHapticEnabled(v => !v)}
        >
          <Ionicons name={isHapticEnabled ? 'phone-portrait' : 'phone-portrait-outline'} size={20} color={isHapticEnabled ? '#3B82F6' : '#9CA3AF'} />
        </TouchableOpacity>
      </View>

      {/* Joystick Controls - Bottom Right */}
      <View style={styles.joystickContainer}>
        <View style={styles.joystickRow}>
          <TouchableOpacity style={[styles.joystickBtn, styles.joystickBtnMain]} onPress={moveForward}>
            <Ionicons name="arrow-up" size={20} color="#fff" />
          </TouchableOpacity>
        </View>
        <View style={styles.joystickRow}>
          <TouchableOpacity style={styles.joystickBtn} onPress={moveLeft}>
            <Ionicons name="arrow-back" size={20} color="#fff" />
          </TouchableOpacity>
          <View style={styles.joystickCenter}>
            <View style={styles.joystickDot} />
          </View>
          <TouchableOpacity style={styles.joystickBtn} onPress={moveRight}>
            <Ionicons name="arrow-forward" size={20} color="#fff" />
          </TouchableOpacity>
        </View>
        <View style={styles.joystickRow}>
          <TouchableOpacity style={styles.joystickBtn} onPress={moveBackward}>
            <Ionicons name="arrow-down" size={20} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F4F6',
  },
  map: {
    width: width,
    height: height,
  },
  destinationMarker: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  viaPoint: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#3B82F6',
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  destinationsBar: {
    position: 'absolute',
    top: 60,
    left: 0,
    right: 0,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  destinationButton: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginHorizontal: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  destinationButtonActive: {
    backgroundColor: '#3B82F6',
  },
  destinationText: {
    color: '#374151',
    fontSize: 14,
    fontWeight: '500',
  },
  destinationTextActive: {
    color: '#FFFFFF',
  },
  controls: {
    position: 'absolute',
    right: 16,
    bottom: 280,
    gap: 8,
  },
  controlButton: {
    backgroundColor: '#FFFFFF',
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 4,
  },
  controlButtonActive: {
    backgroundColor: '#D1FAE5',
  },
  calculateButton: {
    position: 'absolute',
    bottom: 220,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#3B82F6',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 28,
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
    gap: 8,
  },
  calculateButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  navigationCard: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 8,
  },
  routeInfo: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    marginBottom: 16,
  },
  routeStat: {
    alignItems: 'center',
    gap: 4,
  },
  routeStatValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
  },
  currentStep: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingVertical: 12,
  },
  stepInfo: {
    flex: 1,
  },
  stepInstruction: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    lineHeight: 24,
  },
  stepDistance: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 4,
  },
  stepControls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
  },
  stepButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepButtonDisabled: {
    backgroundColor: '#F3F4F6',
  },
  stepCounter: {
    fontSize: 14,
    fontWeight: '500',
    color: '#6B7280',
  },
  arButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#8B5CF6',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 28,
    marginBottom: 16,
    gap: 8,
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  arButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },

  // Mock distance badge
  mockDistBadge: {
    position: 'absolute',
    top: 110,
    left: 16,
    backgroundColor: '#fff',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 4,
    alignItems: 'center',
  },
  mockDistText: { fontSize: 18, fontWeight: 'bold', color: '#3B82F6' },
  mockDistLabel: { fontSize: 10, color: '#9CA3AF', marginTop: 2 },

  // Voice/Haptic Toggles
  togglesContainer: {
    position: 'absolute',
    left: 16,
    bottom: 280,
    gap: 8,
  },
  toggleBtn: {
    backgroundColor: '#fff',
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  toggleBtnActive: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#3B82F6',
  },

  // Joystick Controls
  joystickContainer: {
    position: 'absolute',
    bottom: 100,
    right: 10,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 16,
    padding: 8,
    zIndex: 100,
    gap: 4,
  },
  joystickRow: {
    flexDirection: 'row',
    gap: 4,
    justifyContent: 'center',
  },
  joystickBtn: {
    width: 32,
    height: 32,
    backgroundColor: 'rgba(59,130,246,0.7)',
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  joystickBtnMain: {
    backgroundColor: 'rgba(34,197,94,0.8)',
    borderColor: '#22c55e',
  },
  joystickCenter: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  joystickDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#fff',
  },
});
