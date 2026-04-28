import { useEffect, useRef, useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  Animated, Easing, Modal, ScrollView, Dimensions,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Magnetometer } from 'expo-sensors';
import * as Location from 'expo-location';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { getAccessToken } from '../services/api';
import * as voiceGuidance from '../services/voiceGuidance';
import * as haptic from '../services/haptic';
import { updateMockPosition, getLastPosition } from '../services/locationTracking';

const { width: W, height: H } = Dimensions.get('window');

// Destination type
interface Destination {
  id: string;
  name: string;
  lat: number;
  lng: number;
  icon: string;
  color: string;
}

// calculate bearing from current pos to target
function calcBearing(lat1: number, lng1: number, lat2: number, lng2: number) {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLng = toRad(lng2 - lng1);
  const φ1 = toRad(lat1), φ2 = toRad(lat2);
  const y = Math.sin(dLng) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

function calcDistance(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1), dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

// Get direction info based on relative angle
function getDirectionInfo(angle: number) {
  const a = ((angle % 360) + 360) % 360;
  if (a < 22.5 || a >= 337.5) return { label: 'سِر للأمام',        icon: 'arrow-up',          rotate: 0,   color: '#22c55e' };
  if (a < 67.5)               return { label: 'يمين قليلاً',       icon: 'arrow-forward',     rotate: -45, color: '#84cc16' };
  if (a < 112.5)              return { label: 'اتجه يميناً',       icon: 'arrow-forward',     rotate: 0,   color: '#f59e0b' };
  if (a < 157.5)              return { label: 'يمين حاد',          icon: 'return-down-forward', rotate: 0, color: '#f97316' };
  if (a < 202.5)              return { label: 'استدِر للخلف',      icon: 'refresh',           rotate: 0,   color: '#ef4444' };
  if (a < 247.5)              return { label: 'يسار حاد',          icon: 'return-down-back',  rotate: 0,   color: '#f97316' };
  if (a < 292.5)              return { label: 'اتجه يساراً',       icon: 'arrow-back',        rotate: 0,   color: '#f59e0b' };
  return                             { label: 'يسار قليلاً',        icon: 'arrow-back',        rotate: 45,  color: '#84cc16' };
}

function getHeadingName(h: number) {
  const dirs = ['شمال','شمال شرق','شرق','جنوب شرق','جنوب','جنوب غرب','غرب','شمال غرب'];
  return dirs[Math.round(h / 45) % 8];
}

export default function ARNavigationScreen() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  const navigation = useNavigation();
  const route = useRoute();
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [facing] = useState<'back' | 'front'>('back');

  // Compass
  const [heading, setHeading] = useState(0);
  const compassAnim = useRef(new Animated.Value(0)).current;
  const prevHeading = useRef(0);

  // Location - use mock position for testing
  const [userPos, setUserPos] = useState<{ lat: number; lng: number }>({ lat: 21.4225, lng: 39.8262 });
  const [distance, setDistance] = useState<number | null>(null);

  // Voice & Haptic
  const [isVoiceEnabled, setIsVoiceEnabled] = useState(true);
  const [isHapticEnabled, setIsHapticEnabled] = useState(true);
  const lastSpokenDirection = useRef<string>('');
  const lastSpokenTime = useRef<number>(0);

  // Destinations from API
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [selectedDest, setSelectedDest] = useState<Destination | null>(null);
  const [showDestPicker, setShowDestPicker] = useState(false);
  const [loadingDests, setLoadingDests] = useState(true);
  
  // Target from route params
  const targetLocation = (route.params as any)?.targetLocation;
  const targetName = (route.params as any)?.targetName;

  // Arrow animation
  const arrowScale = useRef(new Animated.Value(1)).current;
  const arrowOpacity = useRef(new Animated.Value(1)).current;

  // Pulse ring
  useEffect(() => {
    const pulse = () => {
      Animated.sequence([
        Animated.timing(arrowScale, { toValue: 1.12, duration: 600, useNativeDriver: true }),
        Animated.timing(arrowScale, { toValue: 1, duration: 600, useNativeDriver: true }),
      ]).start(() => pulse());
    };
    pulse();
  }, []);

  // Magnetometer
  useEffect(() => {
    Magnetometer.setUpdateInterval(100);
    const sub = Magnetometer.addListener(({ x, y }) => {
      let angle = Math.atan2(y, x) * (180 / Math.PI);
      angle = ((angle + 360) % 360);
      // smooth
      let diff = angle - prevHeading.current;
      if (diff > 180) diff -= 360;
      if (diff < -180) diff += 360;
      const smooth = prevHeading.current + diff * 0.15;
      prevHeading.current = smooth;
      setHeading(smooth);

      Animated.timing(compassAnim, {
        toValue: -smooth,
        duration: 100,
        useNativeDriver: true,
        easing: Easing.out(Easing.quad),
      }).start();
    });
    return () => sub.remove();
  }, []);

  // Fetch destinations from API
  useEffect(() => {
    const fetchDestinations = async () => {
      try {
        const API_URL = process.env.EXPO_PUBLIC_API_URL;
        const token = await getAccessToken();
        const res = await fetch(`${API_URL}/pois`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });

        if (res.ok) {
          const json = await res.json();
          const pois = json.data ?? json.pois ?? [];
          const mapped: Destination[] = pois.map((p: any) => ({
            id: p.id,
            name: p.name_ar || p.name,
            lat: p.latitude ?? p.lat,
            lng: p.longitude ?? p.lng,
            icon: p.icon || '📍',
            color: p.color || '#1B5E3B',
          }));
          setDestinations(mapped);
          // Use target from route params if available, otherwise use first destination
          if (targetLocation && targetName) {
            setSelectedDest({
              id: 'target_' + Date.now(),
              name: targetName,
              lat: targetLocation.lat,
              lng: targetLocation.lng,
              icon: '📍',
              color: '#D4AF37',
            });
          } else if (mapped.length > 0) {
            setSelectedDest(mapped[0]);
          }
        }
      } catch (e) {
        console.error('Failed to fetch destinations:', e);
      } finally {
        setLoadingDests(false);
      }
    };

    fetchDestinations();
  }, [targetLocation, targetName]);

  // Initialize mock location and voice
  useEffect(() => {
    updateMockPosition(21.4225, 39.8262);
    voiceGuidance.initVoiceGuidance(lang);
    return () => { voiceGuidance.stopSpeaking(); };
  }, []);

  // Auto-update direction to target with voice + haptic
  const updateDirectionToTarget = useCallback(() => {
    if (!userPos || !selectedDest) return;

    const dist = calcDistance(userPos.lat, userPos.lng, selectedDest.lat, selectedDest.lng);
    setDistance(dist);

    const bear = calcBearing(userPos.lat, userPos.lng, selectedDest.lat, selectedDest.lng);
    const rel = ((bear - heading) + 360) % 360;
    const info = getDirectionInfo(rel);

    // Voice: only if direction label changed + cooldown
    if (isVoiceEnabled) {
      const now = Date.now();
      const changed = lastSpokenDirection.current !== info.label;
      if (changed && now - lastSpokenTime.current > 4000) {
        voiceGuidance.speak(info.label, 'normal');
        lastSpokenDirection.current = info.label;
        lastSpokenTime.current = now;
      }
    }

    // Haptic on direction change
    if (isHapticEnabled && lastSpokenDirection.current !== info.label) {
      if (info.label.includes('خلف') || info.label.includes('حاد')) {
        haptic.heavyImpact();
      } else {
        haptic.mediumImpact();
      }
    }

    // Check arrival
    if (dist <= 3) {
      voiceGuidance.speak(lang === 'ar' ? 'لقد وصلت إلى وجهتك' : 'You have reached your destination', 'urgent');
      haptic.destinationReached();
    }
  }, [userPos, selectedDest, heading, isVoiceEnabled, isHapticEnabled, lang]);

  // Movement functions - bearing-aware
  const moveForward = () => {
    if (!selectedDest) return;
    const step = 0.00003; // ~3m
    setUserPos(prev => {
      const bear = calcBearing(prev.lat, prev.lng, selectedDest.lat, selectedDest.lng);
      const rad = (bear * Math.PI) / 180;
      const newPos = { lat: prev.lat + step * Math.cos(rad), lng: prev.lng + step * Math.sin(rad) };
      updateMockPosition(newPos.lat, newPos.lng);
      if (isHapticEnabled) haptic.lightImpact();
      return newPos;
    });
  };

  const moveBackward = () => {
    if (!selectedDest) return;
    const step = 0.00003;
    setUserPos(prev => {
      const bear = calcBearing(prev.lat, prev.lng, selectedDest.lat, selectedDest.lng) + 180;
      const rad = (bear * Math.PI) / 180;
      const newPos = { lat: prev.lat + step * Math.cos(rad), lng: prev.lng + step * Math.sin(rad) };
      updateMockPosition(newPos.lat, newPos.lng);
      if (isHapticEnabled) haptic.lightImpact();
      return newPos;
    });
  };

  const moveLeft = () => {
    if (!selectedDest) return;
    const step = 0.00003;
    setUserPos(prev => {
      const bear = calcBearing(prev.lat, prev.lng, selectedDest.lat, selectedDest.lng) - 90;
      const rad = (bear * Math.PI) / 180;
      const newPos = { lat: prev.lat + step * Math.cos(rad), lng: prev.lng + step * Math.sin(rad) };
      updateMockPosition(newPos.lat, newPos.lng);
      if (isHapticEnabled) haptic.lightImpact();
      return newPos;
    });
  };

  const moveRight = () => {
    if (!selectedDest) return;
    const step = 0.00003;
    setUserPos(prev => {
      const bear = calcBearing(prev.lat, prev.lng, selectedDest.lat, selectedDest.lng) + 90;
      const rad = (bear * Math.PI) / 180;
      const newPos = { lat: prev.lat + step * Math.cos(rad), lng: prev.lng + step * Math.sin(rad) };
      updateMockPosition(newPos.lat, newPos.lng);
      if (isHapticEnabled) haptic.lightImpact();
      return newPos;
    });
  };

  // Recalculate direction every time position changes
  useEffect(() => {
    updateDirectionToTarget();
  }, [userPos, selectedDest, updateDirectionToTarget]);

  // Derived values
  const bearing = userPos && selectedDest
    ? calcBearing(userPos.lat, userPos.lng, selectedDest.lat, selectedDest.lng)
    : 0;
  const relativeAngle = ((bearing - heading) + 360) % 360;
  
  // Calculate distance
  useEffect(() => {
    if (userPos && selectedDest) {
      const dist = calcDistance(userPos.lat, userPos.lng, selectedDest.lat, selectedDest.lng);
      setDistance(dist);
    }
  }, [userPos, selectedDest]);
  
  const dirInfo = getDirectionInfo(relativeAngle);

  // Arrow rotation animated
  const arrowRot = compassAnim.interpolate({
    inputRange: [-360, 0, 360],
    outputRange: [`${-360 + relativeAngle}deg`, `${relativeAngle}deg`, `${360 + relativeAngle}deg`],
  });

  if (!permission) {
    return (
      <View style={s.center}>
        <Text style={s.centerText}>{lang === 'ar' ? 'جاري التحميل...' : 'Loading...'}</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={s.center}>
        <View style={s.permIcon}>
          <Ionicons name="camera" size={40} color="#C9A227" />
        </View>
        <Text style={s.permTitle}>{lang === 'ar' ? 'إذن الكاميرا مطلوب' : 'Camera Permission Required'}</Text>
        <Text style={s.permSub}>{lang === 'ar' ? 'لتجربة AR الكاملة نحتاج الكاميرا والموقع' : 'For full AR experience we need camera and location'}</Text>
        <TouchableOpacity style={s.permBtn} onPress={requestPermission}>
          <Text style={s.permBtnText}>{lang === 'ar' ? 'منح الإذن' : 'Grant Permission'}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[s.permBtn, { backgroundColor: '#ffffff15', marginTop: 8 }]} onPress={() => navigation.goBack()}>
          <Text style={[s.permBtnText, { color: '#aaa' }]}>{lang === 'ar' ? 'رجوع' : 'Back'}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      {/* Camera */}
      <CameraView style={StyleSheet.absoluteFill} facing={facing} />

      {/* Dark vignette */}
      <View style={s.vignette} pointerEvents="none" />

      {/* ─── TOP BAR ─── */}
      <View style={[s.topBar, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity style={s.glassBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="close" size={22} color="white" />
        </TouchableOpacity>

        {/* Live compass */}
        <View style={s.compassWrap}>
          <Animated.View style={{ transform: [{ rotate: compassAnim.interpolate({ inputRange: [-360,360], outputRange: ['-360deg','360deg'] }) }] }}>
            <Ionicons name="compass" size={18} color="#C9A227" />
          </Animated.View>
          <Text style={s.compassTxt}>{getHeadingName(heading)} · {Math.round(heading)}°</Text>
        </View>

        <TouchableOpacity style={s.glassBtn} onPress={() => setShowDestPicker(true)}>
          <Ionicons name="list" size={22} color="white" />
        </TouchableOpacity>
      </View>

      {/* ─── DISTANCE BADGE ─── */}
      {distance !== null && (
        <View style={[s.distBadge, { top: insets.top + 80 }]}>
          <Text style={s.distNum}>{distance > 1000 ? `${(distance/1000).toFixed(1)}${lang === 'ar' ? 'كم' : 'km'}` : `${distance}${lang === 'ar' ? 'م' : 'm'}`}</Text>
          <Text style={s.distLabel}>{lang === 'ar' ? 'المسافة' : 'Distance'}</Text>
        </View>
      )}

      {/* ─── MAIN ARROW ─── */}
      <View style={s.arrowWrap} pointerEvents="none">
        {/* Outer ring */}
        <Animated.View style={[s.outerRing, { transform: [{ scale: arrowScale }], borderColor: dirInfo.color }]} />
        {/* Arrow circle */}
        <Animated.View style={[s.arrowCircle, { backgroundColor: dirInfo.color, transform: [{ scale: arrowScale }] }]}>
          <Animated.View style={{ transform: [{ rotate: `${relativeAngle}deg` }] }}>
            <Ionicons
              name={dirInfo.icon as any}
              size={52}
              color="white"
            />
          </Animated.View>
        </Animated.View>

        {/* Direction label */}
        <View style={[s.dirLabel, { backgroundColor: dirInfo.color + 'dd' }]}>
          <Text style={s.dirLabelText}>{dirInfo.label}</Text>
        </View>
      </View>

      {/* ─── DESTINATION TAG ─── */}
      {selectedDest && (
        <View style={s.destTag}>
          <Text style={s.destIcon}>{selectedDest.icon}</Text>
          <Text style={s.destName}>{selectedDest.name}</Text>
        </View>
      )}

      {/* ─── VOICE / HAPTIC TOGGLES ─── */}
      <View style={[s.togglesWrap, { top: insets.top + 80, left: 16 }]}>
        <TouchableOpacity
          style={[s.toggleBtn, isVoiceEnabled && s.toggleBtnActive]}
          onPress={() => { setIsVoiceEnabled(v => { const nv = !v; voiceGuidance.setMuted(nv ? false : true); return nv; }); }}
        >
          <Ionicons name={isVoiceEnabled ? 'volume-high' : 'volume-mute'} size={20} color="#fff" />
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.toggleBtn, isHapticEnabled && s.toggleBtnActive]}
          onPress={() => setIsHapticEnabled(v => !v)}
        >
          <Ionicons name={isHapticEnabled ? 'phone-portrait' : 'phone-portrait-outline'} size={20} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* ─── COMPACT JOYSTICK CONTROLS (Bottom Right) ─── */}
      <View style={[s.joystickWrap, { bottom: insets.bottom + 100, right: 16 }]}>
        {/* Top - Forward (toward target) */}
        <View style={s.joystickRow}>
          <TouchableOpacity
            style={[s.joystickBtn, s.joystickMain]}
            onPress={moveForward}
            activeOpacity={0.7}
          >
            <Ionicons name="chevron-up" size={20} color="#fff" />
          </TouchableOpacity>
        </View>
        
        {/* Middle - Left, Center, Right */}
        <View style={s.joystickRow}>
          <TouchableOpacity style={[s.joystickBtn]} onPress={moveLeft} activeOpacity={0.7}>
            <Ionicons name="chevron-back" size={18} color="#fff" />
          </TouchableOpacity>
          
          <TouchableOpacity style={[s.joystickBtn, s.joystickCenter]} activeOpacity={0.7}>
            <View style={s.joystickCenterDot} />
          </TouchableOpacity>
          
          <TouchableOpacity style={[s.joystickBtn]} onPress={moveRight} activeOpacity={0.7}>
            <Ionicons name="chevron-forward" size={18} color="#fff" />
          </TouchableOpacity>
        </View>
        
        {/* Bottom - Backward (away from target) */}
        <View style={s.joystickRow}>
          <TouchableOpacity style={[s.joystickBtn]} onPress={moveBackward} activeOpacity={0.7}>
            <Ionicons name="chevron-down" size={20} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>

      {/* ─── BOTTOM PANEL ─── */}
      <View style={[s.bottomPanel, { paddingBottom: insets.bottom + 12 }]}>
        {/* Progress bar */}
        <View style={s.progressBg}>
          <View style={[s.progressFill, { width: `${Math.min(100, 100 - (distance ?? 0) / 20)}%`, backgroundColor: dirInfo.color }]} />
        </View>

        <View style={s.bottomRow}>
          <View>
            <Text style={s.bottomDest}>{selectedDest?.name || '...'}</Text>
            <Text style={s.bottomSub}>
              {distance !== null ? (distance > 1000 ? `${(distance/1000).toFixed(1)} ${lang === 'ar' ? 'كم' : 'km'}` : `${distance} ${lang === 'ar' ? 'متر' : 'm'}`) : (lang === 'ar' ? 'جاري تحديد الموقع...' : 'Locating...')} · ~{Math.ceil((distance ?? 150) / 80)} ${lang === 'ar' ? 'دقيقة' : 'min'}
            </Text>
          </View>
          <TouchableOpacity 
            style={[s.changeBtn, { backgroundColor: dirInfo.color }]} 
            onPress={() => setShowDestPicker(true)}
            disabled={loadingDests || destinations.length === 0}
          >
            <Ionicons name="swap-vertical" size={18} color="white" />
            <Text style={s.changeBtnText}>{lang === 'ar' ? 'تغيير' : 'Change'}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* ─── DESTINATION PICKER MODAL ─── */}
      <Modal visible={showDestPicker} transparent animationType="slide" onRequestClose={() => setShowDestPicker(false)}>
        <TouchableOpacity style={s.modalOverlay} activeOpacity={1} onPress={() => setShowDestPicker(false)} />
        <View style={s.modalSheet}>
          <View style={s.modalHandle} />
          <Text style={s.modalTitle}>{lang === 'ar' ? 'اختر وجهتك' : 'Choose Destination'}</Text>
          <ScrollView>
            {loadingDests ? (
              <View style={{ padding: 20, alignItems: 'center' }}>
                <Text style={{ color: '#666' }}>{lang === 'ar' ? 'جاري تحميل الوجهات...' : 'Loading destinations...'}</Text>
              </View>
            ) : destinations.length === 0 ? (
              <View style={{ padding: 20, alignItems: 'center' }}>
                <Text style={{ color: '#666' }}>{lang === 'ar' ? 'لا توجد وجهات متاحة' : 'No destinations available'}</Text>
              </View>
            ) : (
              destinations.map(dest => (
                <TouchableOpacity
                  key={dest.id}
                  style={[s.destItem, selectedDest?.id === dest.id && { backgroundColor: dest.color + '22' }]}
                  onPress={() => { setSelectedDest(dest); setShowDestPicker(false); }}
                >
                  <View style={[s.destItemIcon, { backgroundColor: dest.color + '33' }]}>
                    <Text style={{ fontSize: 22 }}>{dest.icon}</Text>
                  </View>
                  <Text style={s.destItemName}>{dest.name}</Text>
                  {selectedDest?.id === dest.id && <Ionicons name="checkmark-circle" size={22} color={dest.color} />}
                </TouchableOpacity>
              ))
            )}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, backgroundColor: '#060611', alignItems: 'center', justifyContent: 'center', padding: 32 },
  centerText: { color: '#aaa', fontSize: 16 },
  permIcon: { width: 90, height: 90, borderRadius: 28, backgroundColor: '#C9A22720', alignItems: 'center', justifyContent: 'center', marginBottom: 20, borderWidth: 1, borderColor: '#C9A22740' },
  permTitle: { color: 'white', fontSize: 22, fontWeight: 'bold', marginBottom: 8 },
  permSub: { color: '#888', fontSize: 14, textAlign: 'center', lineHeight: 22, marginBottom: 28 },
  permBtn: { backgroundColor: '#C9A227', paddingHorizontal: 40, paddingVertical: 14, borderRadius: 18, width: '80%', alignItems: 'center' },
  permBtnText: { color: '#060611', fontWeight: 'bold', fontSize: 16 },
  vignette: { ...StyleSheet.absoluteFillObject, backgroundColor: 'transparent', shadowColor: '#000' },
  topBar: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16 },
  glassBtn: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#00000055', borderWidth: 1, borderColor: '#ffffff20', alignItems: 'center', justifyContent: 'center' },
  compassWrap: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#00000070', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: '#C9A22740' },
  compassTxt: { color: '#C9A227', fontSize: 13, fontWeight: 'bold' },
  distBadge: { position: 'absolute', right: 16, backgroundColor: '#00000080', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10, alignItems: 'center', borderWidth: 1, borderColor: '#ffffff15' },
  distNum: { color: 'white', fontSize: 22, fontWeight: 'bold' },
  distLabel: { color: '#aaa', fontSize: 10, marginTop: 2 },
  arrowWrap: { position: 'absolute', top: '28%', alignSelf: 'center', alignItems: 'center' },
  outerRing: { position: 'absolute', width: 150, height: 150, borderRadius: 75, borderWidth: 2, opacity: 0.4 },
  arrowCircle: { width: 120, height: 120, borderRadius: 60, alignItems: 'center', justifyContent: 'center', shadowOpacity: 0.6, shadowRadius: 24, elevation: 16, shadowColor: '#000' },
  dirLabel: { marginTop: 18, paddingHorizontal: 20, paddingVertical: 8, borderRadius: 20 },
  dirLabelText: { color: 'white', fontSize: 17, fontWeight: 'bold' },
  destTag: { position: 'absolute', top: '56%', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#00000070', paddingHorizontal: 18, paddingVertical: 10, borderRadius: 20, borderWidth: 1, borderColor: '#ffffff15' },
  destIcon: { fontSize: 20 },
  destName: { color: 'white', fontSize: 15, fontWeight: '600' },
  bottomPanel: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#0a0a0fee', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#ffffff10' },
  progressBg: { height: 4, backgroundColor: '#ffffff15', borderRadius: 2, marginBottom: 14, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 2 },
  bottomRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bottomDest: { color: 'white', fontSize: 16, fontWeight: 'bold' },
  bottomSub: { color: '#888', fontSize: 13, marginTop: 3 },
  changeBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 14 },
  changeBtnText: { color: 'white', fontWeight: '600', fontSize: 14 },
  modalOverlay: { flex: 1, backgroundColor: '#00000080' },
  modalSheet: { backgroundColor: '#12121a', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingBottom: 40, maxHeight: '70%', borderTopWidth: 1, borderTopColor: '#ffffff15' },
  modalHandle: { width: 40, height: 4, backgroundColor: '#ffffff30', borderRadius: 2, alignSelf: 'center', marginTop: 12, marginBottom: 8 },
  modalTitle: { color: 'white', fontSize: 18, fontWeight: 'bold', textAlign: 'center', marginBottom: 16 },
  destItem: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#ffffff08' },
  destItemIcon: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  destItemName: { flex: 1, color: 'white', fontSize: 16 },
  
  // Toggle buttons
  togglesWrap: { position: 'absolute', gap: 10, zIndex: 10 },
  toggleBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#00000055', borderWidth: 1, borderColor: '#ffffff20', alignItems: 'center', justifyContent: 'center' },
  toggleBtnActive: { backgroundColor: '#22c55e55', borderColor: '#22c55e' },
  
  // Compact Joystick Styles
  joystickWrap: { position: 'absolute', backgroundColor: '#00000060', borderRadius: 16, padding: 8, borderWidth: 1, borderColor: '#ffffff20', gap: 6 },
  joystickRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 },
  joystickBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#00000070', borderWidth: 1, borderColor: '#ffffff30', alignItems: 'center', justifyContent: 'center' },
  joystickMain: { backgroundColor: '#22c55e50', borderColor: '#22c55e' },
  joystickCenter: { backgroundColor: '#ffffff15', borderColor: '#ffffff30' },
  joystickCenterDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#888' },
});
