import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../App';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export default function LoginScreen() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  const navigation = useNavigation<Nav>();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = () => {
    const e: Record<string, string> = {};
    if (!email) e.email = lang === 'ar' ? 'البريد الإلكتروني مطلوب' : 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.email = lang === 'ar' ? 'البريد الإلكتروني غير صحيح' : 'Invalid email';
    if (!password) e.password = lang === 'ar' ? 'كلمة المرور مطلوبة' : 'Password is required';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleLogin = async () => {
    if (!validate()) return;
    setLoading(true);
    await new Promise(r => setTimeout(r, 1200));
    setLoading(false);
    navigation.replace('Main');
  };

  return (
    <SafeAreaView style={s.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={{ flex: 1, justifyContent: 'center', padding: 24 }}>

          {/* Logo */}
          <View style={s.logoSection}>
            <View style={s.logoCircle}>
              <Ionicons name="compass" size={40} color="white" />
            </View>
            <Text style={s.appName}>هُدى</Text>
            <Text style={s.tagline}>{lang === 'ar' ? 'دليلك في رحلة الإيمان' : 'Your Guide in the Journey of Faith'}</Text>
          </View>

          {/* Form */}
          <View style={s.formCard}>
            <Text style={s.formTitle}>{t('auth.login')}</Text>
            <Text style={s.formSub}>{t('auth.loginSubtitle')}</Text>

            {/* Email */}
            <View style={s.fieldWrap}>
              <Text style={s.label}>{lang === 'ar' ? 'البريد الإلكتروني' : 'Email'}</Text>
              <View style={[s.inputRow, errors.email && s.inputError]}>
                <Ionicons name="mail-outline" size={20} color="#999" style={{ marginLeft: 12 }} />
                <TextInput
                  style={s.input}
                  value={email}
                  onChangeText={setEmail}
                  placeholder="example@email.com"
                  placeholderTextColor="#bbb"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  textAlign="right"
                />
              </View>
              {errors.email ? <Text style={s.errorText}>{errors.email}</Text> : null}
            </View>

            {/* Password */}
            <View style={s.fieldWrap}>
              <Text style={s.label}>{lang === 'ar' ? 'كلمة المرور' : 'Password'}</Text>
              <View style={[s.inputRow, errors.password && s.inputError]}>
                <Ionicons name="lock-closed-outline" size={20} color="#999" style={{ marginLeft: 12 }} />
                <TextInput
                  style={s.input}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="••••••••"
                  placeholderTextColor="#bbb"
                  secureTextEntry={!showPass}
                  textAlign="right"
                />
                <TouchableOpacity onPress={() => setShowPass(!showPass)} style={{ padding: 12 }}>
                  <Ionicons name={showPass ? 'eye-off-outline' : 'eye-outline'} size={20} color="#999" />
                </TouchableOpacity>
              </View>
              {errors.password ? <Text style={s.errorText}>{errors.password}</Text> : null}
            </View>

            <TouchableOpacity style={{ alignSelf: 'flex-end', marginBottom: 20 }}>
              <Text style={s.forgotText}>{lang === 'ar' ? 'نسيت كلمة المرور؟' : 'Forgot password?'}</Text>
            </TouchableOpacity>

            <TouchableOpacity style={[s.loginBtn, loading && { opacity: 0.7 }]} onPress={handleLogin} disabled={loading}>
              {loading ? <ActivityIndicator color="white" /> : <Text style={s.loginBtnText}>{lang === 'ar' ? 'دخول' : 'Login'}</Text>}
            </TouchableOpacity>

            <View style={s.registerRow}>
              <Text style={s.registerText}>{t('auth.noAccount')} </Text>
              <TouchableOpacity onPress={() => navigation.replace('Main')}>
                <Text style={s.registerLink}>{lang === 'ar' ? 'دخول كضيف' : 'Guest Login'}</Text>
              </TouchableOpacity>
            </View>
          </View>

          <Text style={s.footer}>© 2026 هُدى · خدمة الحرمين الشريفين</Text>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F2419' },
  logoSection: { alignItems: 'center', marginBottom: 32 },
  logoCircle: { width: 80, height: 80, borderRadius: 24, backgroundColor: '#1B4D3E', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#C9A227', marginBottom: 12, shadowColor: '#C9A227', shadowOpacity: 0.3, shadowRadius: 12, elevation: 8 },
  appName: { color: '#C9A227', fontSize: 36, fontWeight: 'bold' },
  tagline: { color: '#ffffff70', fontSize: 14, marginTop: 4 },
  formCard: { backgroundColor: 'white', borderRadius: 28, padding: 24, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 20, elevation: 10 },
  formTitle: { fontSize: 24, fontWeight: 'bold', color: '#111', marginBottom: 4 },
  formSub: { color: '#888', fontSize: 14, marginBottom: 24 },
  fieldWrap: { marginBottom: 16 },
  label: { color: '#555', fontSize: 14, fontWeight: '600', marginBottom: 6 },
  inputRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderColor: '#e5e7eb', borderRadius: 14, backgroundColor: '#f9fafb' },
  inputError: { borderColor: '#ef4444' },
  input: { flex: 1, padding: 14, fontSize: 15, color: '#111' },
  errorText: { color: '#ef4444', fontSize: 12, marginTop: 4 },
  forgotText: { color: '#1B4D3E', fontSize: 13, fontWeight: '600' },
  loginBtn: { backgroundColor: '#1B4D3E', borderRadius: 16, paddingVertical: 16, alignItems: 'center', shadowColor: '#1B4D3E', shadowOpacity: 0.3, shadowRadius: 10, elevation: 6 },
  loginBtnText: { color: 'white', fontWeight: 'bold', fontSize: 17 },
  registerRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 20 },
  registerText: { color: '#888', fontSize: 14 },
  registerLink: { color: '#1B4D3E', fontWeight: 'bold', fontSize: 14 },
  footer: { textAlign: 'center', color: '#ffffff40', fontSize: 12, marginTop: 24 },
});
