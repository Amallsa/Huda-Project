import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, SafeAreaView, ActivityIndicator, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { changeLanguage } from '../../i18n/i18n';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { verifyOtp, sendOtp } from '../../services/authService';
import { ApiError } from '../../services/api';

interface Props {
  phone: string;
  expiresIn: number;
  onSuccess: (isNew: boolean) => void;
}

export default function OtpScreen({ phone, expiresIn, onSuccess }: Props) {
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';

  const [otp, setOtp]         = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [countdown, setCount] = useState(expiresIn);
  const refs = Array.from({ length: 6 }, () => useRef<TextInput>(null));

  async function toggleLanguage() {
    const newLang = i18n.language === 'ar' ? 'en' : 'ar';
    await changeLanguage(newLang);
  }

  useEffect(() => {
    if (countdown <= 0) return;
    const id = setInterval(() => setCount(c => c - 1), 1000);
    return () => clearInterval(id);
  }, [countdown]);

  function handleChange(val: string, idx: number) {
    if (!/^\d?$/.test(val)) return;
    const next = [...otp];
    next[idx] = val;
    setOtp(next);
    if (val && idx < 5) refs[idx + 1].current?.focus();
    if (!val && idx > 0) refs[idx - 1].current?.focus();
  }

  async function handleVerify() {
    const code = otp.join('');
    if (code.length < 6) return;
    setLoading(true);
    try {
      const lang     = i18n.language as 'ar' | 'en';
      const userType = (await AsyncStorage.getItem('huda_user_type') as any) ?? 'visitor';
      const { is_new } = await verifyOtp({ phone, otp: code, language: lang, user_type: userType });
      onSuccess(is_new);
    } catch (e) {
      if (e instanceof ApiError && e.detail === 'invalid_otp') {
        Alert.alert('', t('auth.invalidOtp'));
        setOtp(['', '', '', '', '', '']);
        refs[0].current?.focus();
      } else {
        Alert.alert('', t('errors.unknown'));
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    try {
      const res = await sendOtp(phone);
      setCount(res.expires_in);
      setOtp(['', '', '', '', '', '']);
      refs[0].current?.focus();
    } catch {
      Alert.alert('', t('errors.network'));
    }
  }

  return (
    <SafeAreaView style={s.root}>
      {/* Language Toggle */}
      <TouchableOpacity style={s.langBtn} onPress={toggleLanguage}>
        <Ionicons name="globe-outline" size={18} color={GREEN} />
        <Text style={s.langBtnText}>{isRTL ? 'EN' : 'عربي'}</Text>
      </TouchableOpacity>

      <View style={s.inner}>
        <Text style={[s.title, isRTL && s.rtl]}>{t('auth.enterOtp')}</Text>
        <Text style={[s.subtitle, isRTL && s.rtl]}>
          {t('auth.otpSent')} {phone}
        </Text>

        <View style={s.boxes}>
          {otp.map((v, i) => (
            <TextInput
              key={i}
              ref={refs[i]}
              style={[s.box, v && s.boxFilled]}
              value={v}
              onChangeText={val => handleChange(val, i)}
              keyboardType="number-pad"
              maxLength={1}
              selectTextOnFocus
              textAlign="center"
            />
          ))}
        </View>

        <Text style={[s.timer, isRTL && s.rtl]}>
          {countdown > 0
            ? `${t('auth.otpExpiry')} ${countdown} ${t('auth.seconds')}`
            : ''}
        </Text>

        <TouchableOpacity
          style={[s.btn, (loading || otp.join('').length < 6) && s.btnDisabled]}
          onPress={handleVerify}
          disabled={loading || otp.join('').length < 6}
        >
          {loading
            ? <ActivityIndicator color="#fff" />
            : <Text style={s.btnText}>{t('auth.verify')}</Text>
          }
        </TouchableOpacity>

        {countdown <= 0 && (
          <TouchableOpacity onPress={handleResend} style={s.resendBtn}>
            <Text style={s.resendText}>{t('auth.resend')}</Text>
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  );
}

const GREEN = '#1B5E3B';

const s = StyleSheet.create({
  root:       { flex: 1, backgroundColor: '#fff', position: 'relative' },
  langBtn:    { position: 'absolute', top: 50, right: 20, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#f0fdf4', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, zIndex: 10 },
  langBtnText: { fontSize: 14, fontWeight: '600', color: GREEN },
  inner:      { flex: 1, paddingHorizontal: 24, justifyContent: 'center', gap: 14 },
  title:      { fontSize: 22, fontWeight: 'bold', color: '#111' },
  subtitle:   { fontSize: 14, color: '#666' },
  rtl:        { textAlign: 'right' },
  boxes:      { flexDirection: 'row', gap: 10, justifyContent: 'center', marginVertical: 8 },
  box:        { width: 48, height: 56, borderWidth: 1.5, borderColor: '#e2e8f0', borderRadius: 12, fontSize: 22, fontWeight: 'bold', color: '#111', backgroundColor: '#f8fafc' },
  boxFilled:  { borderColor: GREEN, backgroundColor: '#f0fdf4' },
  timer:      { textAlign: 'center', color: '#888', fontSize: 13 },
  btn:        { backgroundColor: GREEN, borderRadius: 14, paddingVertical: 16, alignItems: 'center' },
  btnDisabled:{ opacity: 0.5 },
  btnText:    { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  resendBtn:  { alignItems: 'center', paddingVertical: 8 },
  resendText: { color: GREEN, fontSize: 14, fontWeight: '600' },
});
