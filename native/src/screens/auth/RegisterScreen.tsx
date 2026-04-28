import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, SafeAreaView, ActivityIndicator, Alert,
  KeyboardAvoidingView, Platform, ScrollView,
  Keyboard, TouchableWithoutFeedback,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { changeLanguage } from '../../i18n/i18n';
import { sendOtp } from '../../services/authService';
import { ApiError } from '../../services/api';

interface Props {
  onOtpSent: (phone: string, expiresIn: number, isRegister: boolean) => void;
  onSwitchToLogin: () => void;
}

export default function RegisterScreen({ onOtpSent, onSwitchToLogin }: Props) {
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function toggleLanguage() {
    const newLang = i18n.language === 'ar' ? 'en' : 'ar';
    await changeLanguage(newLang);
  }

  const validate = () => {
    const e: Record<string, string> = {};
    if (!name.trim()) e.name = t('errors.required');
    if (!phone.trim().startsWith('+') || phone.trim().length < 10) {
      e.phone = t('errors.invalidPhone');
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  async function handleRegister() {
    if (!validate()) return;
    setLoading(true);
    try {
      const res = await sendOtp(phone.trim(), name.trim());
      onOtpSent(phone.trim(), res.expires_in, true);
    } catch (e) {
      if (e instanceof ApiError) {
        if (e.detail === 'too_many_attempts') Alert.alert('', t('auth.tooManyAttempts'));
        else if (e.detail === 'phone_exists') Alert.alert('', t('auth.phoneExists'));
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

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1 }}
        >
          <ScrollView
            contentContainerStyle={s.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Header */}
            <View style={s.header}>
              <View style={s.logoCircle}>
                <Ionicons name="person-add" size={32} color="#fff" />
              </View>
              <Text style={[s.title, isRTL && s.rtl]}>{t('auth.createAccount')}</Text>
              <Text style={[s.subtitle, isRTL && s.rtl]}>{t('auth.registerSubtitle')}</Text>
            </View>

            {/* Form */}
            <View style={s.form}>
              {/* Name */}
              <View style={s.fieldWrap}>
                <Text style={[s.label, isRTL && s.rtl]}>{t('profile.name')}</Text>
                <View style={[s.inputRow, errors.name && s.inputError]}>
                  <Ionicons name="person-outline" size={20} color="#999" style={{ marginHorizontal: 12 }} />
                  <TextInput
                    style={[s.input, isRTL && { textAlign: 'right' }]}
                    value={name}
                    onChangeText={setName}
                    placeholder={t('auth.namePlaceholder')}
                    placeholderTextColor="#bbb"
                    autoCapitalize="words"
                    textAlign={isRTL ? 'right' : 'left'}
                  />
                </View>
                {errors.name && <Text style={s.errorText}>{errors.name}</Text>}
              </View>

              {/* Phone */}
              <View style={s.fieldWrap}>
                <Text style={[s.label, isRTL && s.rtl]}>{t('auth.phone')}</Text>
                <View style={[s.inputRow, errors.phone && s.inputError]}>
                  <Ionicons name="call-outline" size={20} color="#999" style={{ marginHorizontal: 12 }} />
                  <TextInput
                    style={[s.input, { letterSpacing: 1 }]}
                    value={phone}
                    onChangeText={setPhone}
                    placeholder="+966501234567"
                    placeholderTextColor="#bbb"
                    keyboardType="phone-pad"
                    textContentType="telephoneNumber"
                    textAlign="left"
                  />
                </View>
                {errors.phone && <Text style={s.errorText}>{errors.phone}</Text>}
              </View>

              {/* Register Button */}
              <TouchableOpacity
                style={[s.btn, loading && s.btnDisabled]}
                onPress={handleRegister}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <Text style={s.btnText}>{t('auth.register')}</Text>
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

              {/* Switch to Login */}
              <View style={s.switchRow}>
                <Text style={s.switchText}>{t('auth.haveAccount')}</Text>
                <TouchableOpacity onPress={onSwitchToLogin}>
                  <Text style={s.switchLink}>{t('auth.login')}</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Footer */}
            <Text style={s.footer}>{t('auth.termsNotice')}</Text>
          </ScrollView>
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
  scrollContent: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 32 },
  header: { alignItems: 'center', marginBottom: 32 },
  logoCircle: { width: 72, height: 72, borderRadius: 20, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center', marginBottom: 16, shadowColor: GREEN, shadowOpacity: 0.3, shadowRadius: 10, elevation: 5 },
  title: { fontSize: 26, fontWeight: 'bold', color: '#111', marginBottom: 8 },
  subtitle: { fontSize: 14, color: '#666', textAlign: 'center' },
  rtl: { textAlign: 'right' },
  form: { gap: 16 },
  fieldWrap: { gap: 6 },
  label: { fontSize: 14, fontWeight: '600', color: '#444' },
  inputRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderColor: '#e2e8f0', borderRadius: 14, backgroundColor: '#f9fafb' },
  inputError: { borderColor: '#ef4444' },
  input: { flex: 1, paddingVertical: 14, paddingRight: 14, fontSize: 16, color: '#111' },
  errorText: { color: '#ef4444', fontSize: 12 },
  btn: { backgroundColor: GREEN, borderRadius: 14, paddingVertical: 16, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', marginTop: 8, shadowColor: GREEN, shadowOpacity: 0.3, shadowRadius: 10, elevation: 5 },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: '#fff', fontSize: 17, fontWeight: 'bold' },
  divider: { flexDirection: 'row', alignItems: 'center', marginVertical: 16 },
  dividerLine: { flex: 1, height: 1, backgroundColor: '#e2e8f0' },
  dividerText: { color: '#999', fontSize: 13, marginHorizontal: 16 },
  switchRow: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  switchText: { color: '#666', fontSize: 14 },
  switchLink: { color: GREEN, fontSize: 14, fontWeight: 'bold' },
  footer: { textAlign: 'center', color: '#aaa', fontSize: 11, marginTop: 24 },
});
