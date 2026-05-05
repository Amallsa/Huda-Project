import { useEffect, useRef, useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  Animated, Easing, Modal, ScrollView, Dimensions, Alert,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Magnetometer } from 'expo-sensors';
import * as Location from 'expo-location';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { getAllPOIs, getNearestPOI } from '../services/colabRouting';
import * as voiceGuidance from '../services/voiceGuidance';
import * as haptic from '../services/haptic';
import { updateMockPosition, getLastPosition } from '../services/locationTracking';

const { width: W, height: H } = Dimensions.get('window');
const MOCK_POS = { lat: 21.4225, lng: 39.8262 };

// ── Types ──
interface Destination {
  id: string; name: string; lat: number; lng: number; icon: string; color: string;
}
interface RouteStep {
  instruction: string;
  distance_m: number;
  lat: number;
  lng: number;
  floor: number;
  floor_change: number;
  step_type: string;
  icon: string;
}

// ── Geo helpers ──
function calcBearing(lat1: number, lng1: number, lat2: number, lng2: number) {
  const r = (d: number) => (d * Math.PI) / 180;
  const dLng = r(lng2 - lng1), φ1 = r(lat1), φ2 = r(lat2);
  const y = Math.sin(dLng) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}
function calcDist(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371000, r = (d: number) => (d * Math.PI) / 180;
  const a = Math.sin(r(lat2 - lat1) / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lng2 - lng1) / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

// اتجاه ديناميكي: يحدد بناءً على الزاوية بين heading الجوال والوجهة
function getDirectionInfo(angle: number, lang: string) {
  const a = ((angle % 360) + 360) % 360;
  const ar = lang === 'ar';
  if (a < 22.5 || a >= 337.5) return { label: ar ? 'سِر للأمام'   : 'Go straight',    icon: 'arrow-up',            color: '#22c55e' };
  if (a < 67.5)               return { label: ar ? 'يمين قليلاً'  : 'Slight right',    icon: 'arrow-forward',       color: '#84cc16' };
  if (a < 112.5)              return { label: ar ? 'اتجه يميناً'  : 'Turn right',       icon: 'arrow-forward',       color: '#f59e0b' };
  if (a < 157.5)              return { label: ar ? 'يمين حاد'     : 'Sharp right',      icon: 'return-down-forward', color: '#f97316' };
  if (a < 202.5)              return { label: ar ? 'استدِر للخلف' : 'U-turn',           icon: 'refresh',             color: '#ef4444' };
  if (a < 247.5)              return { label: ar ? 'يسار حاد'     : 'Sharp left',       icon: 'return-down-back',    color: '#f97316' };
  if (a < 292.5)              return { label: ar ? 'اتجه يساراً'  : 'Turn left',        icon: 'arrow-back',          color: '#f59e0b' };
  return                             { label: ar ? 'يسار قليلاً'   : 'Slight left',     icon: 'arrow-back',          color: '#84cc16' };
}
function getHeadingName(h: number) {
  const d = ['شمال','شمال شرق','شرق','جنوب شرق','جنوب','جنوب غرب','غرب','شمال غرب'];
  return d[Math.round(h / 45) % 8];
}

// ── Fetch route from backend ──
async function fetchRouteSteps(from: {lat:number,lng:number}, to: {lat:number,lng:number}, name: string): Promise<RouteStep[]> {
  try {
    const apiBase = (process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8000').replace(/\/$/, '');
    const url = apiBase.endsWith('/api/v1') ? `${apiBase}/routing/route` : `${apiBase}/api/v1/routing/route`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from_lat: from.lat, from_lng: from.lng,
        target_lat: to.lat, target_lng: to.lng,
        target_name: name, target_level: '0', user_level: '0',
      }),
    });
    if (res.ok) {
      const d = await res.json();
      if (d.found && d.steps?.length) {
        return d.steps.map((s: any) => ({
          instruction: s.instruction, distance_m: Math.round(s.distance_m),
          lat: s.lat ?? to.lat, lng: s.lng ?? to.lng,
          floor: s.floor ?? 0, floor_change: s.floor_change ?? 0,
          step_type: s.step_type ?? 'walk', icon: s.icon ?? 'navigate',
        }));
      }
    }
  } catch (e) { console.warn('AR fetchRoute error:', e); }
  return [];
}

// ══════════════════════════════════════════════════════════════════════════════
export default function ARNavigationScreen() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  const navigation = useNavigation();
  const route = useRoute();
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();

  // ── State ──
  const [heading, setHeading] = useState(0);
  const prevHeading = useRef(0);
  const compassAnim = useRef(new Animated.Value(0)).current;
  const arrowScale = useRef(new Animated.Value(1)).current;

  const [userPos, setUserPos] = useState(MOCK_POS);
  const [distance, setDistance] = useState<number | null>(null);

  const [isVoiceEnabled, setIsVoiceEnabled] = useState(true);
  const [isHapticEnabled, setIsHapticEnabled] = useState(true);
  const lastSpokenDir = useRef('');
  const lastSpokenAt = useRef(0);

  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [selectedDest, setSelectedDest] = useState<Destination | null>(null);
  const [showDestPicker, setShowDestPicker] = useState(false);
  const [loadingDests, setLoadingDests] = useState(true);
  const [showServices, setShowServices] = useState(false);

  // ── Route steps (from backend) ──
  const [routeSteps, setRouteSteps] = useState<RouteStep[]>([]);
  const [currentStepIdx, setCurrentStepIdx] = useState(0);
  const [routeLoaded, setRouteLoaded] = useState(false);
  const [arrived, setArrived] = useState(false);

  const targetLocation = (route.params as any)?.targetLocation;
  const targetName = (route.params as any)?.targetName;

  // ── Pulse animation ──
  useEffect(() => {
    const pulse = () => {
      Animated.sequence([
        Animated.timing(arrowScale, { toValue: 1.12, duration: 600, useNativeDriver: true }),
        Animated.timing(arrowScale, { toValue: 1, duration: 600, useNativeDriver: true }),
      ]).start(() => pulse());
    };
    pulse();
  }, []);

  // ── Magnetometer (compass) ──
  useEffect(() => {
    Magnetometer.setUpdateInterval(100);
    const sub = Magnetometer.addListener(({ x, y }) => {
      let angle = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
      let diff = angle - prevHeading.current;
      if (diff > 180) diff -= 360;
      if (diff < -180) diff += 360;
      const smooth = prevHeading.current + diff * 0.15;
      prevHeading.current = smooth;
      setHeading(smooth);
      Animated.timing(compassAnim, { toValue: -smooth, duration: 100, useNativeDriver: true, easing: Easing.out(Easing.quad) }).start();
    });
    return () => sub.remove();
  }, []);

  // ── Voice init ──
  useEffect(() => {
    updateMockPosition(MOCK_POS.lat, MOCK_POS.lng);
    voiceGuidance.initVoiceGuidance(lang);
    return () => { voiceGuidance.stopSpeaking(); };
  }, []);

  // ── Load destinations ──
  useEffect(() => {
    (async () => {
      try {
        const data = await getAllPOIs();
        const mapped: Destination[] = data.map((p: any) => ({
          id: p.id, name: p.name_ar || p.name, lat: p.lat, lng: p.lng,
          icon: p.icon || '📍', color: p.color || '#1B5E3B',
        }));
        setDestinations(mapped);
        if (targetLocation && targetName) {
          setSelectedDest({ id: 'target', name: targetName, lat: targetLocation.lat, lng: targetLocation.lng, icon: '📍', color: '#D4AF37' });
        } else if (mapped.length > 0) {
          setSelectedDest(mapped[0]);
        }
      } catch (e) { console.error(e); }
      finally { setLoadingDests(false); }
    })();
  }, [targetLocation, targetName]);

  // ── Fetch route when destination changes ──
  useEffect(() => {
    if (!selectedDest) return;
    setRouteLoaded(false);
    setArrived(false);
    setCurrentStepIdx(0);
    (async () => {
      const steps = await fetchRouteSteps(userPos, selectedDest, selectedDest.name);
      setRouteSteps(steps);
      setRouteLoaded(true);
      if (steps.length > 0 && isVoiceEnabled) {
        voiceGuidance.speak(steps[0].instruction, 'normal');
        lastSpokenDir.current = steps[0].instruction;
        lastSpokenAt.current = Date.now();
      }
    })();
  }, [selectedDest]);

  // ── الخطوة الحالية ──
  const currentStep = routeSteps[currentStepIdx] ?? null;
  const nextStepPoint = routeSteps[currentStepIdx + 1] ?? (selectedDest ? { lat: selectedDest.lat, lng: selectedDest.lng } : null);

  // ── التقدم التلقائي: يتعرف على اتجاه الجوال ويتقدم للخطوة التالية ──
  const autoAdvanceStep = useCallback(() => {
    if (!currentStep || !userPos || arrived) return;

    // المسافة لنقطة الخطوة الحالية
    const distToStep = calcDist(userPos.lat, userPos.lng, currentStep.lat, currentStep.lng);

    // إذا اقتربنا من نقطة الخطوة (< 8 متر) ← ننتقل للخطوة التالية
    if (distToStep < 8 && currentStepIdx < routeSteps.length - 1) {
      const newIdx = currentStepIdx + 1;
      setCurrentStepIdx(newIdx);
      const newStep = routeSteps[newIdx];

      if (isVoiceEnabled && newStep) {
        voiceGuidance.speak(newStep.instruction, newStep.step_type === 'arrive' ? 'urgent' : 'normal');
        lastSpokenDir.current = newStep.instruction;
        lastSpokenAt.current = Date.now();
      }
      if (isHapticEnabled) {
        if (newStep?.floor_change !== 0) haptic.heavyImpact();
        else haptic.mediumImpact();
      }
      return;
    }

    // وصلنا! (آخر خطوة وقريبين)
    if (distToStep < 5 && currentStepIdx === routeSteps.length - 1) {
      setArrived(true);
      voiceGuidance.speak(lang === 'ar' ? 'لقد وصلت إلى وجهتك' : 'You arrived!', 'urgent');
      haptic.destinationReached();
    }
  }, [currentStep, userPos, currentStepIdx, routeSteps, arrived, isVoiceEnabled, isHapticEnabled, lang]);

  // ── حساب الاتجاه الديناميكي (يتغير مع دوران الجوال) ──
  const targetPoint = currentStep ?? selectedDest;
  const bearingToTarget = userPos && targetPoint ? calcBearing(userPos.lat, userPos.lng, targetPoint.lat, targetPoint.lng) : 0;
  const relativeAngle = ((bearingToTarget - heading) + 360) % 360;
  const dirInfo = getDirectionInfo(relativeAngle, lang);

  // ── Voice + Haptic ديناميكي: يتغير لما تدور الجوال ──
  useEffect(() => {
    if (!targetPoint || !userPos) return;
    const dist = calcDist(userPos.lat, userPos.lng, targetPoint.lat, targetPoint.lng);
    setDistance(selectedDest ? calcDist(userPos.lat, userPos.lng, selectedDest.lat, selectedDest.lng) : dist);

    // صوت ديناميكي: يتغير لما تدور الجوال
    if (isVoiceEnabled && !arrived) {
      const now = Date.now();
      if (lastSpokenDir.current !== dirInfo.label && now - lastSpokenAt.current > 3000) {
        voiceGuidance.speak(dirInfo.label, 'normal');
        lastSpokenDir.current = dirInfo.label;
        lastSpokenAt.current = now;
      }
    }

    // هابتيك عند تغير الاتجاه
    if (isHapticEnabled) {
      if (dirInfo.label.includes('خلف') || dirInfo.label.includes('حاد') || dirInfo.label.includes('U-turn') || dirInfo.label.includes('Sharp')) {
        // لا شيء هنا - haptic فقط عند تقدم الخطوات
      }
    }

    autoAdvanceStep();
  }, [heading, userPos, targetPoint, dirInfo.label]);

  // ── Mock movement (للتجربة) ──
  const mockMove = useCallback((bearOffset: number) => {
    if (!selectedDest) return;
    const step = 0.00003;
    setUserPos(prev => {
      const bear = calcBearing(prev.lat, prev.lng, selectedDest.lat, selectedDest.lng) + bearOffset;
      const rad = (bear * Math.PI) / 180;
      const np = { lat: prev.lat + step * Math.cos(rad), lng: prev.lng + step * Math.sin(rad) };
      updateMockPosition(np.lat, np.lng);
      if (isHapticEnabled) haptic.lightImpact();
      return np;
    });
  }, [selectedDest, isHapticEnabled]);

  // ── البحث عن أقرب خدمة ──
  const findService = useCallback(async (type: string) => {
    setShowServices(false);
    try {
      const result = await getNearestPOI({ lat: userPos.lat, lng: userPos.lng, poi_type: type, max_distance_m: 1000 });
      if (result?.found) {
        setSelectedDest({
          id: result.poi.id, name: result.poi.name, lat: result.poi.lat, lng: result.poi.lng,
          icon: result.poi.icon || '📍', color: result.poi.color || '#1B5E3B',
        });
      } else {
        Alert.alert(lang === 'ar' ? 'غير متوفر' : 'Not found', lang === 'ar' ? 'لم يتم العثور على خدمة قريبة' : 'No nearby service found');
      }
    } catch { Alert.alert('Error'); }
  }, [userPos, lang]);

  // ── Permission screens ──
  if (!permission) return <View style={s.center}><Text style={s.centerTxt}>...</Text></View>;
  if (!permission.granted) return (
    <View style={s.center}>
      <View style={s.permIcon}><Ionicons name="camera" size={40} color="#C9A227" /></View>
      <Text style={s.permTitle}>{lang === 'ar' ? 'إذن الكاميرا مطلوب' : 'Camera Permission Required'}</Text>
      <Text style={s.permSub}>{lang === 'ar' ? 'نحتاج الكاميرا لتجربة الواقع المعزز' : 'Camera needed for AR'}</Text>
      <TouchableOpacity style={s.permBtn} onPress={requestPermission}><Text style={s.permBtnTxt}>{lang === 'ar' ? 'منح الإذن' : 'Grant'}</Text></TouchableOpacity>
      <TouchableOpacity style={[s.permBtn, { backgroundColor: '#ffffff15', marginTop: 8 }]} onPress={() => navigation.goBack()}>
        <Text style={[s.permBtnTxt, { color: '#aaa' }]}>{lang === 'ar' ? 'رجوع' : 'Back'}</Text>
      </TouchableOpacity>
    </View>
  );

  // ══════════════════════════════════════════════════════════════════════════
  return (
    <View style={{ flex: 1 }}>
      <CameraView style={StyleSheet.absoluteFill} facing="back" />
      <View style={s.vignette} pointerEvents="none" />

      {/* ─── TOP BAR ─── */}
      <View style={[s.topBar, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity style={s.glassBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="close" size={22} color="white" />
        </TouchableOpacity>
        <View style={s.compassWrap}>
          <Animated.View style={{ transform: [{ rotate: compassAnim.interpolate({ inputRange: [-360, 360], outputRange: ['-360deg', '360deg'] }) }] }}>
            <Ionicons name="compass" size={18} color="#C9A227" />
          </Animated.View>
          <Text style={s.compassTxt}>{getHeadingName(heading)} · {Math.round(heading)}°</Text>
        </View>
        <TouchableOpacity style={s.glassBtn} onPress={() => setShowDestPicker(true)}>
          <Ionicons name="list" size={22} color="white" />
        </TouchableOpacity>
      </View>

      {/* ─── STEP INFO BANNER ─── */}
      {currentStep && !arrived && (
        <View style={[s.stepBanner, { top: insets.top + 70 }]}>
          <View style={[s.stepIconBg, { backgroundColor: dirInfo.color }]}>
            <Ionicons name={dirInfo.icon as any} size={24} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.stepInstr} numberOfLines={2}>{currentStep.instruction}</Text>
            {currentStep.distance_m > 0 && (
              <Text style={s.stepDist}>{currentStep.distance_m > 1000 ? `${(currentStep.distance_m/1000).toFixed(1)} كم` : `${currentStep.distance_m} م`}</Text>
            )}
          </View>
          <View style={s.stepCounterBadge}>
            <Text style={s.stepCounterTxt}>{currentStepIdx + 1}/{routeSteps.length}</Text>
          </View>
        </View>
      )}

      {/* ─── ARRIVED BANNER ─── */}
      {arrived && (
        <View style={[s.arrivedBanner, { top: insets.top + 70 }]}>
          <Ionicons name="checkmark-circle" size={32} color="#22c55e" />
          <Text style={s.arrivedTxt}>{lang === 'ar' ? 'وصلت إلى وجهتك!' : 'You arrived!'}</Text>
        </View>
      )}

      {/* ─── DISTANCE BADGE ─── */}
      {distance !== null && (
        <View style={[s.distBadge, { top: insets.top + 140 }]}>
          <Text style={s.distNum}>{distance > 1000 ? `${(distance/1000).toFixed(1)}` : `${distance}`}</Text>
          <Text style={s.distUnit}>{distance > 1000 ? (lang === 'ar' ? 'كم' : 'km') : (lang === 'ar' ? 'م' : 'm')}</Text>
        </View>
      )}

      {/* ─── MAIN DIRECTION ARROW ─── */}
      <View style={s.arrowWrap} pointerEvents="none">
        <Animated.View style={[s.outerRing, { transform: [{ scale: arrowScale }], borderColor: dirInfo.color }]} />
        <Animated.View style={[s.arrowCircle, { backgroundColor: dirInfo.color, transform: [{ scale: arrowScale }] }]}>
          <Animated.View style={{ transform: [{ rotate: `${relativeAngle}deg` }] }}>
            <Ionicons name={dirInfo.icon as any} size={52} color="white" />
          </Animated.View>
        </Animated.View>
        <View style={[s.dirLabel, { backgroundColor: dirInfo.color + 'dd' }]}>
          <Text style={s.dirLabelTxt}>{dirInfo.label}</Text>
        </View>
      </View>

      {/* ─── DESTINATION TAG ─── */}
      {selectedDest && (
        <View style={s.destTag}>
          <Text style={{ fontSize: 20 }}>{selectedDest.icon}</Text>
          <Text style={s.destTagName}>{selectedDest.name}</Text>
        </View>
      )}

      {/* ─── TOGGLES (Voice / Haptic) ─── */}
      <View style={[s.togglesWrap, { top: insets.top + 140, left: 16 }]}>
        <TouchableOpacity style={[s.toggleBtn, isVoiceEnabled && s.toggleActive]} onPress={() => setIsVoiceEnabled(v => { voiceGuidance.setMuted(v); return !v; })}>
          <Ionicons name={isVoiceEnabled ? 'volume-high' : 'volume-mute'} size={20} color="#fff" />
        </TouchableOpacity>
        <TouchableOpacity style={[s.toggleBtn, isHapticEnabled && s.toggleActive]} onPress={() => setIsHapticEnabled(v => !v)}>
          <Ionicons name={isHapticEnabled ? 'phone-portrait' : 'phone-portrait-outline'} size={20} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* ─── SERVICES FAB ─── */}
      <View style={[s.servicesFab, { bottom: insets.bottom + 190, left: 16 }]}>
        {showServices && (
          <View style={s.servicesPopup}>
            <TouchableOpacity style={[s.serviceItem, { backgroundColor: '#06B6D4' }]} onPress={() => findService('toilet')}>
              <Ionicons name="water" size={16} color="#fff" /><Text style={s.serviceItemTxt}>{lang === 'ar' ? 'دورة مياه' : 'Toilet'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.serviceItem, { backgroundColor: '#10B981' }]} onPress={() => findService('elevator')}>
              <Ionicons name="arrow-up" size={16} color="#fff" /><Text style={s.serviceItemTxt}>{lang === 'ar' ? 'مصعد' : 'Elevator'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.serviceItem, { backgroundColor: '#EF4444' }]} onPress={() => findService('emergency')}>
              <Ionicons name="medkit" size={16} color="#fff" /><Text style={s.serviceItemTxt}>{lang === 'ar' ? 'طوارئ' : 'Emergency'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.serviceItem, { backgroundColor: '#F59E0B' }]} onPress={() => findService('security')}>
              <Ionicons name="shield-checkmark" size={16} color="#fff" /><Text style={s.serviceItemTxt}>{lang === 'ar' ? 'أمن' : 'Security'}</Text>
            </TouchableOpacity>
          </View>
        )}
        <TouchableOpacity style={s.servicesFabBtn} onPress={() => setShowServices(v => !v)}>
          <Ionicons name={showServices ? 'close' : 'flash'} size={20} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* ─── JOYSTICK (mock movement) ─── */}
      <View style={[s.joystickWrap, { bottom: insets.bottom + 100, right: 16 }]}>
        <View style={s.joyRow}>
          <TouchableOpacity style={[s.joyBtn, s.joyMain]} onPress={() => mockMove(0)} activeOpacity={0.7}>
            <Ionicons name="chevron-up" size={20} color="#fff" />
          </TouchableOpacity>
        </View>
        <View style={s.joyRow}>
          <TouchableOpacity style={s.joyBtn} onPress={() => mockMove(-90)} activeOpacity={0.7}><Ionicons name="chevron-back" size={18} color="#fff" /></TouchableOpacity>
          <View style={s.joyCenter}><View style={s.joyDot} /></View>
          <TouchableOpacity style={s.joyBtn} onPress={() => mockMove(90)} activeOpacity={0.7}><Ionicons name="chevron-forward" size={18} color="#fff" /></TouchableOpacity>
        </View>
        <View style={s.joyRow}>
          <TouchableOpacity style={s.joyBtn} onPress={() => mockMove(180)} activeOpacity={0.7}><Ionicons name="chevron-down" size={20} color="#fff" /></TouchableOpacity>
        </View>
      </View>

      {/* ─── BOTTOM PANEL ─── */}
      <View style={[s.bottomPanel, { paddingBottom: insets.bottom + 12 }]}>
        <View style={s.progressBg}>
          <View style={[s.progressFill, {
            width: `${routeSteps.length > 0 ? Math.min(100, ((currentStepIdx + 1) / routeSteps.length) * 100) : 0}%`,
            backgroundColor: dirInfo.color,
          }]} />
        </View>
        <View style={s.bottomRow}>
          <View style={{ flex: 1 }}>
            <Text style={s.bottomDest}>{selectedDest?.name || '...'}</Text>
            <Text style={s.bottomSub}>
              {distance !== null ? (distance > 1000 ? `${(distance/1000).toFixed(1)} ${lang === 'ar' ? 'كم' : 'km'}` : `${distance} ${lang === 'ar' ? 'متر' : 'm'}`) : '...'}
              {' · ~'}{Math.ceil((distance ?? 100) / 80)} {lang === 'ar' ? 'دقيقة' : 'min'}
              {routeSteps.length > 0 && ` · ${routeSteps.length} ${lang === 'ar' ? 'خطوات' : 'steps'}`}
            </Text>
          </View>
          <TouchableOpacity style={[s.changeBtn, { backgroundColor: dirInfo.color }]} onPress={() => setShowDestPicker(true)}>
            <Ionicons name="swap-vertical" size={18} color="white" />
            <Text style={s.changeBtnTxt}>{lang === 'ar' ? 'تغيير' : 'Change'}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* ─── DESTINATION PICKER ─── */}
      <Modal visible={showDestPicker} transparent animationType="slide" onRequestClose={() => setShowDestPicker(false)}>
        <TouchableOpacity style={s.modalOverlay} activeOpacity={1} onPress={() => setShowDestPicker(false)} />
        <View style={s.modalSheet}>
          <View style={s.modalHandle} />
          <Text style={s.modalTitle}>{lang === 'ar' ? 'اختر وجهتك' : 'Choose Destination'}</Text>
          <ScrollView>
            {loadingDests ? (
              <Text style={{ color: '#666', textAlign: 'center', padding: 20 }}>{lang === 'ar' ? 'جاري التحميل...' : 'Loading...'}</Text>
            ) : destinations.map(d => (
              <TouchableOpacity key={d.id} style={[s.destRow, selectedDest?.id === d.id && { backgroundColor: d.color + '22' }]}
                onPress={() => { setSelectedDest(d); setShowDestPicker(false); }}>
                <View style={[s.destRowIcon, { backgroundColor: d.color + '33' }]}><Text style={{ fontSize: 22 }}>{d.icon}</Text></View>
                <View style={{ flex: 1 }}>
                  <Text style={s.destRowName}>{d.name}</Text>
                  <Text style={s.destRowDist}>{calcDist(userPos.lat, userPos.lng, d.lat, d.lng)}م</Text>
                </View>
                {selectedDest?.id === d.id && <Ionicons name="checkmark-circle" size={22} color={d.color} />}
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
const s = StyleSheet.create({
  center: { flex: 1, backgroundColor: '#060611', alignItems: 'center', justifyContent: 'center', padding: 32 },
  centerTxt: { color: '#aaa', fontSize: 16 },
  permIcon: { width: 90, height: 90, borderRadius: 28, backgroundColor: '#C9A22720', alignItems: 'center', justifyContent: 'center', marginBottom: 20, borderWidth: 1, borderColor: '#C9A22740' },
  permTitle: { color: 'white', fontSize: 22, fontWeight: 'bold', marginBottom: 8 },
  permSub: { color: '#888', fontSize: 14, textAlign: 'center', lineHeight: 22, marginBottom: 28 },
  permBtn: { backgroundColor: '#C9A227', paddingHorizontal: 40, paddingVertical: 14, borderRadius: 18, width: '80%', alignItems: 'center' },
  permBtnTxt: { color: '#060611', fontWeight: 'bold', fontSize: 16 },
  vignette: { ...StyleSheet.absoluteFillObject, backgroundColor: 'transparent' },

  topBar: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16 },
  glassBtn: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#00000055', borderWidth: 1, borderColor: '#ffffff20', alignItems: 'center', justifyContent: 'center' },
  compassWrap: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#00000070', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: '#C9A22740' },
  compassTxt: { color: '#C9A227', fontSize: 13, fontWeight: 'bold' },

  stepBanner: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#000000cc', borderRadius: 18, padding: 14, borderWidth: 1, borderColor: '#ffffff15', zIndex: 10 },
  stepIconBg: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  stepInstr: { color: '#fff', fontSize: 15, fontWeight: 'bold', textAlign: 'right' },
  stepDist: { color: '#aaa', fontSize: 12, marginTop: 3, textAlign: 'right' },
  stepCounterBadge: { backgroundColor: '#ffffff20', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4 },
  stepCounterTxt: { color: '#ccc', fontSize: 11, fontWeight: '600' },

  arrivedBanner: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: '#22c55e22', borderRadius: 18, padding: 16, borderWidth: 1.5, borderColor: '#22c55e', zIndex: 10 },
  arrivedTxt: { color: '#22c55e', fontSize: 18, fontWeight: 'bold' },

  distBadge: { position: 'absolute', right: 16, backgroundColor: '#00000080', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10, alignItems: 'center', borderWidth: 1, borderColor: '#ffffff15', flexDirection: 'row', gap: 4 },
  distNum: { color: 'white', fontSize: 24, fontWeight: 'bold' },
  distUnit: { color: '#aaa', fontSize: 14, marginTop: 4 },

  arrowWrap: { position: 'absolute', top: '32%', alignSelf: 'center', alignItems: 'center' },
  outerRing: { position: 'absolute', width: 150, height: 150, borderRadius: 75, borderWidth: 2, opacity: 0.4 },
  arrowCircle: { width: 120, height: 120, borderRadius: 60, alignItems: 'center', justifyContent: 'center', shadowOpacity: 0.6, shadowRadius: 24, elevation: 16, shadowColor: '#000' },
  dirLabel: { marginTop: 18, paddingHorizontal: 20, paddingVertical: 8, borderRadius: 20 },
  dirLabelTxt: { color: 'white', fontSize: 17, fontWeight: 'bold' },

  destTag: { position: 'absolute', top: '58%', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#00000070', paddingHorizontal: 18, paddingVertical: 10, borderRadius: 20, borderWidth: 1, borderColor: '#ffffff15' },
  destTagName: { color: 'white', fontSize: 15, fontWeight: '600' },

  togglesWrap: { position: 'absolute', gap: 10, zIndex: 10 },
  toggleBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#00000055', borderWidth: 1, borderColor: '#ffffff20', alignItems: 'center', justifyContent: 'center' },
  toggleActive: { backgroundColor: '#22c55e55', borderColor: '#22c55e' },

  servicesFab: { position: 'absolute', zIndex: 20 },
  servicesFabBtn: { width: 50, height: 50, borderRadius: 25, backgroundColor: '#FF6B00', alignItems: 'center', justifyContent: 'center', elevation: 8, shadowColor: '#FF6B00', shadowOpacity: 0.5, shadowRadius: 8, borderWidth: 2, borderColor: '#fff' },
  servicesPopup: { gap: 6, marginBottom: 10 },
  serviceItem: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, elevation: 5, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 4 },
  serviceItemTxt: { color: '#fff', fontWeight: 'bold', fontSize: 13 },

  joystickWrap: { position: 'absolute', backgroundColor: '#00000060', borderRadius: 16, padding: 8, borderWidth: 1, borderColor: '#ffffff20', gap: 6 },
  joyRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 },
  joyBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#00000070', borderWidth: 1, borderColor: '#ffffff30', alignItems: 'center', justifyContent: 'center' },
  joyMain: { backgroundColor: '#22c55e50', borderColor: '#22c55e' },
  joyCenter: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#ffffff15', alignItems: 'center', justifyContent: 'center' },
  joyDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#888' },

  bottomPanel: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#0a0a0fee', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#ffffff10' },
  progressBg: { height: 4, backgroundColor: '#ffffff15', borderRadius: 2, marginBottom: 14, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 2 },
  bottomRow: { flexDirection: 'row', alignItems: 'center' },
  bottomDest: { color: 'white', fontSize: 16, fontWeight: 'bold' },
  bottomSub: { color: '#888', fontSize: 13, marginTop: 3 },
  changeBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 14 },
  changeBtnTxt: { color: 'white', fontWeight: '600', fontSize: 14 },

  modalOverlay: { flex: 1, backgroundColor: '#00000080' },
  modalSheet: { backgroundColor: '#12121a', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingBottom: 40, maxHeight: '70%', borderTopWidth: 1, borderTopColor: '#ffffff15' },
  modalHandle: { width: 40, height: 4, backgroundColor: '#ffffff30', borderRadius: 2, alignSelf: 'center', marginTop: 12, marginBottom: 8 },
  modalTitle: { color: 'white', fontSize: 18, fontWeight: 'bold', textAlign: 'center', marginBottom: 16 },
  destRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#ffffff08' },
  destRowIcon: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  destRowName: { color: 'white', fontSize: 16, fontWeight: '600' },
  destRowDist: { color: '#888', fontSize: 12, marginTop: 2 },
});
