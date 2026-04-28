import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, SafeAreaView, ActivityIndicator, Alert,
  KeyboardAvoidingView, Platform, Keyboard, TouchableWithoutFeedback,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { changeLanguage } from '../../i18n/i18n';
import { sendOtp } from '../../services/authService';
import { ApiError } from '../../services/api';

interface Props {
  onOtpSent: (phone: string, expiresIn: number, isRegister: boolean) => void;
  onSwitchToRegister: () => void;
}

export default function PhoneScreen({ onOtpSent, onSwitchToRegister }: Props) {
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);

  async function toggleLanguage() {
    const newLang = i18n.language === 'ar' ? 'en' : 'ar';
    await changeLanguage(newLang);
  }

  async function handleSend() {
    const trimmed = phone.trim();
    if (!trimmed.startsWith('+') || trimmed.length < 10) {
      Alert.alert('', t('errors.invalidPhone'));
      return;
    }
    setLoading(true);
    try {
      const res = await sendOtp(trimmed);
      onOtpSent(trimmed, res.expires_in, false);
    } catch (e) {
      if (e instanceof ApiError) {
        if (e.detail === 'too_many_attempts') Alert.alert('', t('auth.tooManyAttempts'));
        else if (e.detail === 'phone_not_found') Alert.alert('', t('auth.phoneNotFound'));
        else Alert.alert('', t('errors.unknown'));
      } else {
        Alert.alert('', t('errors.network'));
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
      <SafeAreaView style={s.root}>
        {/* Language Toggle - Glass */}
        <BlurView intensity={80} tint="light" style={s.langBlur}>
          <TouchableOpacity style={s.langBtn} onPress={toggleLanguage}>
            <Ionicons name="globe-outline" size={18} color={GREEN} />
            <Text style={s.langBtnText}>{isRTL ? 'EN' : 'عربي'}</Text>
          </TouchableOpacity>
        </BlurView>

        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.inner}>
          {/* Header */}
          <View style={s.header}>
            <View style={s.logoCircle}>
              <Ionicons name="log-in" size={32} color="#fff" />
            </View>
            <Text style={[s.title, isRTL && s.rtl]}>{t('auth.login')}</Text>
            <Text style={[s.subtitle, isRTL && s.rtl]}>{t('auth.loginSubtitle')}</Text>
          </View>

          {/* Phone Input */}
          <View style={s.fieldWrap}>
            <Text style={[s.label, isRTL && s.rtl]}>{t('auth.phone')}</Text>
            <View style={s.inputRow}>
              <Ionicons name="call-outline" size={20} color="#999" style={{ marginHorizontal: 12 }} />
              <TextInput
                style={s.input}
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                textContentType="telephoneNumber"
                placeholder="+966501234567"
                placeholderTextColor="#aaa"
                textAlign="left"
              />
            </View>
            <Text style={[s.hint, isRTL && s.rtl]}>{t('auth.phoneHint')}</Text>
          </View>

          <TouchableOpacity style={[s.btn, loading && s.btnDisabled]} onPress={handleSend} disabled={loading}>
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Text style={s.btnText}>{t('auth.sendOtp')}</Text>
                <Ionicons name="arrow-forward" size={20} color="#fff" style={{ marginLeft: 8 }} />
              </>
            )}
          </TouchableOpacity>

          {/* Divider */}
          <View style={s.divider}>
            <View style={s.dividerLine} />
            <Text style={s.dividerText}>{t('auth.or')}</Text>
            <View style={s.dividerLine} />
          </View>

          {/* Switch to Register */}
          <View style={s.switchRow}>
            <Text style={s.switchText}>{t('auth.noAccount')}</Text>
            <TouchableOpacity onPress={onSwitchToRegister}>
              <Text style={s.switchLink}>{t('auth.createAccount')}</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </TouchableWithoutFeedback>
  );
}

const GREEN = '#1B5E3B';

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fff' },
  langBlur: { position: 'absolute', top: 50, right: 20, borderRadius: 20, overflow: 'hidden', zIndex: 10 },
  langBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 10 },
  langBtnText: { fontSize: 14, fontWeight: '600', color: GREEN },
  inner: { flex: 1, paddingHorizontal: 24, justifyContent: 'center', gap: 12 },
  header: { alignItems: 'center', marginBottom: 24 },
  logoCircle: { width: 72, height: 72, borderRadius: 20, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center', marginBottom: 16, shadowColor: GREEN, shadowOpacity: 0.3, shadowRadius: 10, elevation: 5 },
  title: { fontSize: 26, fontWeight: 'bold', color: '#111', marginBottom: 8 },
  subtitle: { fontSize: 14, color: '#666', textAlign: 'center' },
  rtl: { textAlign: 'right' },
  fieldWrap: { gap: 6 },
  label: { fontSize: 14, fontWeight: '600', color: '#444' },
  inputRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderColor: '#e2e8f0', borderRadius: 14, backgroundColor: '#f9fafb' },
  input: { flex: 1, paddingVertical: 14, paddingRight: 14, fontSize: 18, color: '#111', letterSpacing: 1 },
  hint: { fontSize: 12, color: '#888' },
  btn: { backgroundColor: GREEN, borderRadius: 14, paddingVertical: 16, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', marginTop: 8, shadowColor: GREEN, shadowOpacity: 0.3, shadowRadius: 10, elevation: 5 },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: '#fff', fontSize: 17, fontWeight: 'bold' },
  divider: { flexDirection: 'row', alignItems: 'center', marginVertical: 16 },
  dividerLine: { flex: 1, height: 1, backgroundColor: '#e2e8f0' },
  dividerText: { color: '#999', fontSize: 13, marginHorizontal: 16 },
  switchRow: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  switchText: { color: '#666', fontSize: 14 },
  switchLink: { color: GREEN, fontSize: 14, fontWeight: 'bold' },
});
