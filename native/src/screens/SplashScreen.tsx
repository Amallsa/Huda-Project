import { useEffect, useRef, useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  Animated, StatusBar, Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../App';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

const { width } = Dimensions.get('window');

type Nav = NativeStackNavigationProp<RootStackParamList, 'Splash'>;

const prayerTimes = (lang: string) => [
  { name: lang === 'ar' ? 'الفجر' : 'Fajr', time: '04:32', next: false },
  { name: lang === 'ar' ? 'الظهر' : 'Dhuhr', time: '12:15', next: true },
  { name: lang === 'ar' ? 'العصر' : 'Asr', time: '15:48', next: false },
  { name: lang === 'ar' ? 'المغرب' : 'Maghrib', time: '18:52', next: false },
  { name: lang === 'ar' ? 'العشاء' : 'Isha', time: '20:22', next: false },
];

const crowdData = (lang: string) => [
  { zone: lang === 'ar' ? 'المطاف' : 'Mataf', pct: 85, color: '#ef4444' },
  { zone: lang === 'ar' ? 'المسعى' : 'Sai', pct: 65, color: '#f97316' },
  { zone: lang === 'ar' ? 'البوابات' : 'Gates', pct: 45, color: '#22c55e' },
];

const elderlyServices = (lang: string) => [
  { icon: 'accessibility', text: lang === 'ar' ? 'طواف كبار السن - الدور الأرضي' : 'Elderly Tawaf - Ground Floor' },
  { icon: 'car-sport', text: lang === 'ar' ? 'عربات القولف - جميع البوابات' : 'Golf Carts - All Gates' },
  { icon: 'medkit', text: lang === 'ar' ? 'كراسي المقعدين - 25 نقطة' : 'Wheelchairs - 25 points' },
];

const newsItems = (lang: string) => [
  { icon: 'alert-circle', text: lang === 'ar' ? 'ازدحام كبير في المطاف - يُنصح بالتأخر' : 'Heavy crowding in Mataf - Delay advised', type: 'warn' },
  { icon: 'water', text: lang === 'ar' ? 'مياه زمزم متوفرة في جميع النقاط' : 'Zamzam water available at all points', type: 'info' },
  { icon: 'trending-down', text: lang === 'ar' ? 'انخفاض الازدحام في منطقة السعي' : 'Crowding decreased in Sai area', type: 'good' },
];

export default function SplashScreen() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  const navigation = useNavigation<Nav>();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const rotateAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.8)).current;
  const [currentTime, setCurrentTime] = useState('');

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(now.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' }));
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);

    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 1000, useNativeDriver: true }),
      Animated.spring(scaleAnim, { toValue: 1, tension: 50, friction: 7, useNativeDriver: true }),
    ]).start();

    Animated.loop(
      Animated.timing(rotateAnim, { toValue: 1, duration: 8000, useNativeDriver: true })
    ).start();

    return () => clearInterval(interval);
  }, []);

  const spin = rotateAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <SafeAreaView className="flex-1 bg-[#0F2419]">
      <StatusBar barStyle="light-content" backgroundColor="#0F2419" />
      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
        
        {/* Header Logo */}
        <Animated.View style={{ opacity: fadeAnim, transform: [{ scale: scaleAnim }] }}
          className="items-center pt-10 pb-6">
          <View className="relative items-center justify-center w-32 h-32">
            <View className="absolute w-32 h-32 rounded-full border-2 border-[#C9A227]/30" />
            <View className="absolute w-24 h-24 rounded-full border border-[#C9A227]/20" />
            <View className="w-28 h-28 rounded-full bg-gradient-to-br items-center justify-center"
              style={{ backgroundColor: '#1B4D3E' }}>
              <Animated.View style={{ transform: [{ rotate: spin }] }}>
                <Ionicons name="compass" size={40} color="#C9A227" />
              </Animated.View>
            </View>
          </View>
          <Text className="text-5xl font-bold text-[#C9A227] mt-4" style={{ fontFamily: 'System' }}>هُدى</Text>
          <Text className="text-[#C9A227]/70 text-sm mt-1">{lang === 'ar' ? 'دليلك في رحلة الإيمان' : 'Your Guide in the Journey of Faith'}</Text>
          <Text className="text-white/40 text-xs mt-2">{currentTime}</Text>
        </Animated.View>

        <View className="px-4 space-y-4">

          {/* Prayer Times */}
          <View className="bg-[#1B4D3E]/80 rounded-2xl p-4 border border-[#C9A227]/20">
            <View className="flex-row items-center gap-2 mb-3">
              <Ionicons name="time" size={18} color="#C9A227" />
              <Text className="text-[#C9A227] font-bold text-base">{lang === 'ar' ? 'أوقات الصلاة' : 'Prayer Times'}</Text>
            </View>
            <View className="flex-row flex-wrap gap-2">
              {prayerTimes(lang).map((p: any) => (
                <View key={p.name} className={`flex-1 min-w-[18%] items-center rounded-xl py-2 px-1 ${p.next ? 'bg-[#C9A227]' : 'bg-white/10'}`}>
                  <Text className={`text-xs font-medium ${p.next ? 'text-[#1B4D3E]' : 'text-white/70'}`}>{p.name}</Text>
                  <Text className={`text-sm font-bold mt-1 ${p.next ? 'text-[#1B4D3E]' : 'text-white'}`}>{p.time}</Text>
                  {p.next && <View className="w-1.5 h-1.5 rounded-full bg-[#1B4D3E] mt-1" />}
                </View>
              ))}
            </View>
          </View>

          {/* Crowd Density */}
          <View className="bg-[#1B4D3E]/80 rounded-2xl p-4 border border-[#C9A227]/20">
            <View className="flex-row items-center gap-2 mb-3">
              <Ionicons name="people" size={18} color="#C9A227" />
              <Text className="text-[#C9A227] font-bold text-base">{lang === 'ar' ? 'نسبة الازدحام' : 'Crowd Density'}</Text>
              <View className="mr-auto bg-red-500/20 rounded-full px-2 py-0.5">
                <Text className="text-red-300 text-xs">78% - {lang === 'ar' ? 'مزدحم' : 'Crowded'}</Text>
              </View>
            </View>
            {crowdData(lang).map((zone: any) => (
              <View key={zone.zone} className="mb-2">
                <View className="flex-row justify-between mb-1">
                  <Text className="text-white/80 text-sm">{zone.zone}</Text>
                  <Text className="text-white text-sm font-bold">{zone.pct}%</Text>
                </View>
                <View className="h-2 bg-white/10 rounded-full overflow-hidden">
                  <View style={{ width: `${zone.pct}%`, backgroundColor: zone.color, height: '100%', borderRadius: 4 }} />
                </View>
              </View>
            ))}
          </View>

          {/* Elderly Services */}
          <View className="bg-[#1B4D3E]/80 rounded-2xl p-4 border border-[#C9A227]/20">
            <View className="flex-row items-center gap-2 mb-3">
              <Ionicons name="heart" size={18} color="#C9A227" />
              <Text className="text-[#C9A227] font-bold text-base">{lang === 'ar' ? 'خدمات كبار السن' : 'Elderly Services'}</Text>
            </View>
            {elderlyServices(lang).map((s: any) => (
              <View key={s.text} className="flex-row items-center gap-3 mb-2">
                <View className="w-8 h-8 rounded-full bg-[#C9A227]/20 items-center justify-center">
                  <Ionicons name={s.icon as any} size={16} color="#C9A227" />
                </View>
                <Text className="text-white/80 text-sm flex-1">{s.text}</Text>
              </View>
            ))}
          </View>

          {/* News */}
          <View className="bg-[#1B4D3E]/80 rounded-2xl p-4 border border-[#C9A227]/20">
            <View className="flex-row items-center gap-2 mb-3">
              <Ionicons name="newspaper" size={18} color="#C9A227" />
              <Text className="text-[#C9A227] font-bold text-base">{lang === 'ar' ? 'أخبار وتحديثات' : 'News & Updates'}</Text>
            </View>
            {newsItems(lang).map((n: any) => (
              <View key={n.text} className="flex-row items-start gap-3 mb-3">
                <Ionicons
                  name={n.icon as any} size={18}
                  color={n.type === 'warn' ? '#f97316' : n.type === 'good' ? '#22c55e' : '#60a5fa'}
                />
                <Text className="text-white/80 text-sm flex-1">{n.text}</Text>
              </View>
            ))}
          </View>

          {/* Enter Button */}
          <TouchableOpacity
            onPress={() => navigation.replace('Login')}
            className="bg-[#C9A227] rounded-2xl py-4 items-center mt-2"
            style={{ shadowColor: '#C9A227', shadowOpacity: 0.4, shadowRadius: 12, elevation: 8 }}
          >
            <Text className="text-[#1B4D3E] font-bold text-lg">{lang === 'ar' ? 'دخول مباشر' : 'Enter'}</Text>
          </TouchableOpacity>

          <Text className="text-center text-white/30 text-xs pb-2">© 2026 {lang === 'ar' ? 'هُدى - خدمة الحرمين الشريفين' : 'Huda - Haramain Services'}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
