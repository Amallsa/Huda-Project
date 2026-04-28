import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  SafeAreaView, Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { changeLanguage } from '../../i18n/i18n';
import AsyncStorage from '@react-native-async-storage/async-storage';

type UserType = 'hajj' | 'umrah' | 'visitor';

interface Props {
  onDone: () => void;
}

export default function OnboardingScreen({ onDone }: Props) {
  const { t, i18n } = useTranslation();
  const [userType, setUserType] = useState<UserType>('umrah');
  const isRTL = i18n.language === 'ar';
  const [fadeAnim] = useState(new Animated.Value(0));

  async function toggleLanguage() {
    const newLang = i18n.language === 'ar' ? 'en' : 'ar';
    await changeLanguage(newLang);
  }

  React.useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start();
  }, []);

  async function finish() {
    await AsyncStorage.setItem('huda_user_type', userType);
    onDone();
  }

  const userTypes: { type: UserType; icon: string; emoji: string }[] = [
    { type: 'hajj', icon: 'ribbon', emoji: '🕋' },
    { type: 'umrah', icon: 'moon', emoji: '🌙' },
    { type: 'visitor', icon: 'walk', emoji: '🚶' },
  ];

  return (
    <SafeAreaView style={s.root}>
      {/* Language Toggle */}
      <TouchableOpacity style={s.langBtn} onPress={toggleLanguage}>
        <Ionicons name="globe-outline" size={18} color={GREEN} />
        <Text style={s.langBtnText}>{isRTL ? 'EN' : 'عربي'}</Text>
      </TouchableOpacity>

      <Animated.View style={[s.container, { opacity: fadeAnim }]}>
        {/* Header */}
        <View style={s.header}>
          <View style={s.logoCircle}>
            <Ionicons name="compass" size={40} color="#fff" />
          </View>
          <Text style={[s.title, isRTL && s.rtl]}>{t('onboarding.welcome')}</Text>
          <Text style={[s.subtitle, isRTL && s.rtl]}>{t('onboarding.subtitle')}</Text>
        </View>

        {/* User Type Selection */}
        <View style={s.section}>
          <Text style={[s.label, isRTL && s.rtl]}>{t('onboarding.chooseType')}</Text>
          
          <View style={s.cardsContainer}>
            {userTypes.map(({ type, emoji }) => (
              <TouchableOpacity
                key={type}
                style={[s.card, userType === type && s.cardActive]}
                onPress={() => setUserType(type)}
                activeOpacity={0.8}
              >
                <Text style={s.cardEmoji}>{emoji}</Text>
                <Text style={[s.cardText, userType === type && s.cardTextActive]}>
                  {t(`onboarding.${type}`)}
                </Text>
                {userType === type && (
                  <View style={s.checkBadge}>
                    <Ionicons name="checkmark" size={14} color="#fff" />
                  </View>
                )}
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity style={s.btn} onPress={finish}>
            <Text style={s.btnText}>{t('onboarding.continue')}</Text>
            <Ionicons name="arrow-forward" size={20} color="#fff" style={{ marginLeft: 8 }} />
          </TouchableOpacity>
        </View>
      </Animated.View>
    </SafeAreaView>
  );
}

const GREEN  = '#1B5E3B';
const LIGHT  = '#f0fdf4';
const GOLD   = '#C9A227';

const s = StyleSheet.create({
  root:          { flex: 1, backgroundColor: '#fff', position: 'relative' },
  langBtn:       { position: 'absolute', top: 50, right: 20, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#f0fdf4', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, zIndex: 10 },
  langBtnText:   { fontSize: 14, fontWeight: '600', color: GREEN },
  container:     { flex: 1, justifyContent: 'center', paddingHorizontal: 24 },
  header:        { alignItems: 'center', marginBottom: 40 },
  logoCircle:    { width: 80, height: 80, borderRadius: 24, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: GOLD, marginBottom: 16, shadowColor: GREEN, shadowOpacity: 0.3, shadowRadius: 10, elevation: 5 },
  title:         { fontSize: 28, fontWeight: 'bold', color: GREEN, marginBottom: 8 },
  subtitle:      { fontSize: 15, color: '#555', textAlign: 'center' },
  rtl:           { textAlign: 'right', writingDirection: 'rtl' },
  section:       { gap: 20 },
  label:         { fontSize: 18, color: '#333', fontWeight: '600', textAlign: 'center', marginBottom: 8 },
  cardsContainer: { flexDirection: 'row', gap: 12, justifyContent: 'center' },
  card:          { flex: 1, paddingVertical: 20, borderRadius: 16, alignItems: 'center', borderWidth: 2, borderColor: '#e2e8f0', backgroundColor: '#fafafa', gap: 8, position: 'relative' },
  cardActive:    { borderColor: GREEN, backgroundColor: LIGHT },
  cardEmoji:     { fontSize: 32 },
  cardText:      { fontSize: 14, color: '#555', fontWeight: '600' },
  cardTextActive:{ color: GREEN, fontWeight: '700' },
  checkBadge:    { position: 'absolute', top: 8, right: 8, width: 22, height: 22, borderRadius: 11, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' },
  btn:           { backgroundColor: GREEN, borderRadius: 16, paddingVertical: 16, alignItems: 'center', marginTop: 16, flexDirection: 'row', justifyContent: 'center', shadowColor: GREEN, shadowOpacity: 0.3, shadowRadius: 10, elevation: 5 },
  btnText:       { color: '#fff', fontSize: 17, fontWeight: 'bold' },
});
