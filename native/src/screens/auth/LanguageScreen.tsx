import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  SafeAreaView, Animated, Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { changeLanguage } from '../../i18n/i18n';

const { width } = Dimensions.get('window');

interface Props {
  onDone: (lang: 'ar' | 'en') => void;
}

export default function LanguageScreen({ onDone }: Props) {
  const [selected, setSelected] = useState<'ar' | 'en' | null>(null);
  const [fadeAnim] = useState(new Animated.Value(0));

  React.useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 800,
      useNativeDriver: true,
    }).start();
  }, []);

  async function handleSelect(lang: 'ar' | 'en') {
    setSelected(lang);
    await changeLanguage(lang);
    setTimeout(() => onDone(lang), 300);
  }

  return (
    <SafeAreaView style={s.root}>
      <Animated.View style={[s.container, { opacity: fadeAnim }]}>
        {/* Logo Section */}
        <View style={s.logoSection}>
          <View style={s.logoCircle}>
            <Ionicons name="compass" size={48} color="#fff" />
          </View>
          <Text style={s.appName}>هُدى</Text>
          <Text style={s.appNameEn}>Huda</Text>
        </View>

        {/* Language Selection */}
        <View style={s.langSection}>
          <Text style={s.selectTitle}>اختر لغتك</Text>
          <Text style={s.selectTitleEn}>Choose your language</Text>

          <View style={s.langCards}>
            {/* Arabic */}
            <TouchableOpacity
              style={[s.langCard, selected === 'ar' && s.langCardActive]}
              onPress={() => handleSelect('ar')}
              activeOpacity={0.8}
            >
              <View style={[s.flagCircle, { backgroundColor: '#006C35' }]}>
                <Text style={s.flagEmoji}>🇸🇦</Text>
              </View>
              <Text style={[s.langName, selected === 'ar' && s.langNameActive]}>العربية</Text>
              <Text style={[s.langSub, selected === 'ar' && s.langSubActive]}>Arabic</Text>
              {selected === 'ar' && (
                <View style={s.checkBadge}>
                  <Ionicons name="checkmark" size={16} color="#fff" />
                </View>
              )}
            </TouchableOpacity>

            {/* English */}
            <TouchableOpacity
              style={[s.langCard, selected === 'en' && s.langCardActive]}
              onPress={() => handleSelect('en')}
              activeOpacity={0.8}
            >
              <View style={[s.flagCircle, { backgroundColor: '#012169' }]}>
                <Text style={s.flagEmoji}>🇬🇧</Text>
              </View>
              <Text style={[s.langName, selected === 'en' && s.langNameActive]}>English</Text>
              <Text style={[s.langSub, selected === 'en' && s.langSubActive]}>الإنجليزية</Text>
              {selected === 'en' && (
                <View style={s.checkBadge}>
                  <Ionicons name="checkmark" size={16} color="#fff" />
                </View>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Footer */}
        <View style={s.footer}>
          <Text style={s.footerText}>يمكنك تغيير اللغة لاحقاً من الإعدادات</Text>
          <Text style={s.footerTextEn}>You can change language later in settings</Text>
        </View>
      </Animated.View>
    </SafeAreaView>
  );
}

const GREEN = '#1B5E3B';
const GOLD = '#C9A227';

const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0F2419',
  },
  container: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  logoSection: {
    alignItems: 'center',
    marginBottom: 48,
  },
  logoCircle: {
    width: 100,
    height: 100,
    borderRadius: 30,
    backgroundColor: GREEN,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: GOLD,
    shadowColor: GOLD,
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 10,
    marginBottom: 16,
  },
  appName: {
    fontSize: 42,
    fontWeight: 'bold',
    color: GOLD,
    marginBottom: 4,
  },
  appNameEn: {
    fontSize: 18,
    color: '#ffffff80',
    letterSpacing: 4,
  },
  langSection: {
    backgroundColor: '#fff',
    borderRadius: 28,
    padding: 24,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 10,
  },
  selectTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#111',
    textAlign: 'center',
  },
  selectTitleEn: {
    fontSize: 14,
    color: '#888',
    textAlign: 'center',
    marginBottom: 24,
  },
  langCards: {
    flexDirection: 'row',
    gap: 16,
  },
  langCard: {
    flex: 1,
    backgroundColor: '#f8fafc',
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#e2e8f0',
    position: 'relative',
  },
  langCardActive: {
    borderColor: GREEN,
    backgroundColor: '#f0fdf4',
    shadowColor: GREEN,
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 5,
  },
  flagCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  flagEmoji: {
    fontSize: 32,
  },
  langName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#334155',
    marginBottom: 4,
  },
  langNameActive: {
    color: GREEN,
  },
  langSub: {
    fontSize: 12,
    color: '#94a3b8',
  },
  langSubActive: {
    color: '#22c55e',
  },
  checkBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: GREEN,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    marginTop: 32,
    alignItems: 'center',
  },
  footerText: {
    color: '#ffffff60',
    fontSize: 12,
    marginBottom: 4,
  },
  footerTextEn: {
    color: '#ffffff40',
    fontSize: 11,
  },
});
