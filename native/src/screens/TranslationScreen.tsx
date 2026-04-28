import { useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, ScrollView, StyleSheet, Modal, ActivityIndicator, Clipboard } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

const languages = [
  { code: 'ar', name: 'العربية', nameEn: 'Arabic' },
  { code: 'en', name: 'الإنجليزية', nameEn: 'English' },
  { code: 'ur', name: 'الأردية', nameEn: 'Urdu' },
  { code: 'fr', name: 'الفرنسية', nameEn: 'French' },
  { code: 'id', name: 'الإندونيسية', nameEn: 'Indonesian' },
  { code: 'tr', name: 'التركية', nameEn: 'Turkish' },
  { code: 'ms', name: 'الملايوية', nameEn: 'Malay' },
];

const mockTranslations: Record<string, string> = {
  'أين المطاف؟': 'Where is the Tawaf area?',
  'أين السعي؟': 'Where is the Sai area?',
  'أين دورات المياه؟': 'Where is the restroom?',
  'أين ماء زمزم؟': 'Where is Zamzam water?',
  'أنا مريض': 'I am sick',
  'أحتاج مساعدة': 'I need help',
};

const quickPhrases = ['أين المطاف؟', 'أين دورات المياه؟', 'أحتاج مساعدة', 'شكراً', 'كم السعر؟'];

export default function TranslationScreen() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  const [sourceText, setSourceText] = useState('');
  const [translatedText, setTranslatedText] = useState('');
  const [sourceLang, setSourceLang] = useState('ar');
  const [targetLang, setTargetLang] = useState('en');
  const [isListening, setIsListening] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [langPicker, setLangPicker] = useState<'source' | 'target' | null>(null);
  const [history, setHistory] = useState([
    { id: 1, from: 'ar', to: 'en', source: 'أين دورات المياه؟', result: 'Where is the restroom?' },
    { id: 2, from: 'ar', to: 'en', source: 'كم وقت الصلاة؟', result: 'What time is the prayer?' },
  ]);

  const getLangName = (code: string) => languages.find(l => l.code === code)?.name ?? code;

  const translate = async () => {
    if (!sourceText.trim()) return;
    setIsTranslating(true);
    await new Promise(r => setTimeout(r, 900));
    const result = mockTranslations[sourceText] ?? `[${targetLang.toUpperCase()}]: ${sourceText}`;
    setTranslatedText(result);
    setHistory(h => [{ id: Date.now(), from: sourceLang, to: targetLang, source: sourceText, result }, ...h]);
    setIsTranslating(false);
  };

  const swap = () => {
    setSourceLang(targetLang);
    setTargetLang(sourceLang);
    setSourceText(translatedText);
    setTranslatedText(sourceText);
  };

  const copy = () => {
    Clipboard.setString(translatedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const voiceInput = () => {
    setIsListening(true);
    setTimeout(() => { setSourceText('أين المطاف؟'); setIsListening(false); }, 1500);
  };

  return (
    <SafeAreaView style={s.container}>
      {/* Header */}
      <View style={s.header}>
        <Text style={s.title}>{t('translation.title')}</Text>
        <View style={s.headerIcon}>
          <Ionicons name="language" size={20} color="#C9A227" />
        </View>
      </View>
      {/* Ticker */}
      <View style={s.ticker}>
        <View style={s.tickerBadge}><Text style={s.tickerBadgeText}>{t('translation.live')}</Text></View>
        <Text style={s.tickerText}>⚡ ازدحام المطاف 85% · الظهر بعد ساعتين</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {/* Lang Selector */}
        <View style={s.langRow}>
          <TouchableOpacity style={s.langBtn} onPress={() => setLangPicker('source')}>
            <Text style={s.langBtnText}>{getLangName(sourceLang)}</Text>
            <Ionicons name="chevron-down" size={14} color="#666" />
          </TouchableOpacity>
          <TouchableOpacity style={s.swapBtn} onPress={swap}>
            <Ionicons name="swap-horizontal" size={22} color="#1B4D3E" />
          </TouchableOpacity>
          <TouchableOpacity style={[s.langBtn, { backgroundColor: '#1B4D3E22' }]} onPress={() => setLangPicker('target')}>
            <Text style={[s.langBtnText, { color: '#1B4D3E' }]}>{getLangName(targetLang)}</Text>
            <Ionicons name="chevron-down" size={14} color="#1B4D3E" />
          </TouchableOpacity>
        </View>

        {/* Source Input */}
        <View style={s.card}>
          <View style={s.cardHeader}>
            <Text style={s.cardLabel}>{t('translation.sourceText')}</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {sourceText ? (
                <TouchableOpacity onPress={() => setSourceText('')} style={s.iconBtn}>
                  <Ionicons name="close" size={16} color="#999" />
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity onPress={voiceInput} style={[s.iconBtn, isListening && { backgroundColor: '#fee2e2' }]}>
                <Ionicons name="mic" size={16} color={isListening ? '#ef4444' : '#666'} />
              </TouchableOpacity>
            </View>
          </View>
          <TextInput
            style={s.input}
            value={sourceText}
            onChangeText={setSourceText}
            placeholder={lang === 'ar' ? 'اكتب النص هنا...' : 'Type text here...'}
            placeholderTextColor="#aaa"
            multiline
            textAlign="right"
          />
          <Text style={s.charCount}>{sourceText.length}/500</Text>
        </View>

        {/* Translate Button */}
        <TouchableOpacity
          style={[s.translateBtn, (!sourceText.trim() || isTranslating) && { opacity: 0.5 }]}
          onPress={translate}
          disabled={!sourceText.trim() || isTranslating}
        >
          {isTranslating
            ? <ActivityIndicator color="white" />
            : <><Ionicons name="language" size={20} color="white" /><Text style={s.translateBtnText}>{t('translation.translate')}</Text></>
          }
        </TouchableOpacity>

        {/* Result */}
        {translatedText ? (
          <View style={[s.card, { backgroundColor: '#f0fdf4', borderColor: '#86efac', borderWidth: 1 }]}>
            <View style={s.cardHeader}>
              <Text style={[s.cardLabel, { color: '#16a34a' }]}>{t('translation.translatedText')}</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity onPress={copy} style={s.iconBtn}>
                  <Ionicons name={copied ? 'checkmark' : 'copy-outline'} size={16} color="#16a34a" />
                </TouchableOpacity>
                <TouchableOpacity style={s.iconBtn}>
                  <Ionicons name="volume-high" size={16} color="#16a34a" />
                </TouchableOpacity>
              </View>
            </View>
            <Text style={[s.resultText, targetLang !== 'ar' && { textAlign: 'left' }]}>{translatedText}</Text>
          </View>
        ) : null}

        {/* Quick Phrases */}
        <Text style={s.sectionTitle}>{t('translation.quickPhrases')}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {quickPhrases.map((p) => (
            <TouchableOpacity key={p} style={s.phraseBtn} onPress={() => setSourceText(p)}>
              <Text style={s.phraseBtnText}>{p}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* History Toggle */}
        <TouchableOpacity style={s.historyToggle} onPress={() => setShowHistory(!showHistory)}>
          <Ionicons name="time-outline" size={18} color="#666" />
          <Text style={s.historyToggleText}>{t('translation.history')}</Text>
          <Ionicons name={showHistory ? 'chevron-up' : 'chevron-down'} size={16} color="#666" />
        </TouchableOpacity>

        {showHistory && history.map((h) => (
          <View key={h.id} style={s.historyItem}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
              <Text style={s.historyLang}>{h.from.toUpperCase()}</Text>
              <Ionicons name="arrow-forward" size={12} color="#999" />
              <Text style={s.historyLang}>{h.to.toUpperCase()}</Text>
            </View>
            <Text style={s.historySource}>{h.source}</Text>
            <Text style={s.historyResult}>{h.result}</Text>
          </View>
        ))}
      </ScrollView>

      {/* Lang Picker Modal */}
      <Modal visible={!!langPicker} transparent animationType="slide" onRequestClose={() => setLangPicker(null)}>
        <View style={s.modalOverlay}>
          <View style={s.modalSheet}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>{t('translation.chooseLanguage')}</Text>
              <TouchableOpacity onPress={() => setLangPicker(null)}>
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>
            <ScrollView>
              {languages.map((lang) => {
                const selected = langPicker === 'source' ? sourceLang === lang.code : targetLang === lang.code;
                return (
                  <TouchableOpacity
                    key={lang.code}
                    style={[s.modalItem, selected && { backgroundColor: '#f0fdf4' }]}
                    onPress={() => {
                      if (langPicker === 'source') setSourceLang(lang.code);
                      else setTargetLang(lang.code);
                      setLangPicker(null);
                    }}
                  >
                    <Text style={[s.modalItemText, selected && { color: '#1B4D3E', fontWeight: 'bold' }]}>{lang.name}</Text>
                    {selected && <Ionicons name="checkmark" size={20} color="#1B4D3E" />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F2419' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#C9A22730' },
  title: { color: '#C9A227', fontSize: 20, fontWeight: 'bold' },
  headerIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#1B4D3E', alignItems: 'center', justifyContent: 'center' },
  ticker: { backgroundColor: '#1B4D3E', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, gap: 8 },
  tickerBadge: { backgroundColor: '#C9A227', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  tickerBadgeText: { color: '#1B4D3E', fontSize: 10, fontWeight: 'bold' },
  tickerText: { color: 'white', fontSize: 11, opacity: 0.85, flex: 1 },
  langRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'white', borderRadius: 16, padding: 12, marginBottom: 12, gap: 8 },
  langBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#f1f5f9', borderRadius: 12, paddingVertical: 10 },
  langBtnText: { fontWeight: '600', color: '#333' },
  swapBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#1B4D3E22', alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: 'white', borderRadius: 16, padding: 14, marginBottom: 12 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  cardLabel: { color: '#888', fontSize: 13 },
  iconBtn: { width: 30, height: 30, borderRadius: 8, backgroundColor: '#f1f5f9', alignItems: 'center', justifyContent: 'center' },
  input: { fontSize: 17, color: '#111', minHeight: 100, textAlignVertical: 'top' },
  charCount: { color: '#ccc', fontSize: 11, textAlign: 'left', marginTop: 6 },
  translateBtn: { backgroundColor: '#1B4D3E', borderRadius: 16, paddingVertical: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginBottom: 12 },
  translateBtnText: { color: 'white', fontWeight: 'bold', fontSize: 16 },
  resultText: { fontSize: 18, color: '#111', lineHeight: 28 },
  sectionTitle: { color: '#C9A227', fontWeight: 'bold', fontSize: 14, marginBottom: 10, marginTop: 4 },
  phraseBtn: { backgroundColor: 'white', borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8 },
  phraseBtnText: { color: '#333', fontSize: 13 },
  historyToggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 16 },
  historyToggleText: { color: '#aaa', fontSize: 14 },
  historyItem: { backgroundColor: 'white', borderRadius: 14, padding: 14, marginBottom: 10 },
  historyLang: { color: '#999', fontSize: 11, fontWeight: 'bold' },
  historySource: { color: '#111', fontSize: 14, marginBottom: 4 },
  historyResult: { color: '#1B4D3E', fontSize: 14, fontWeight: '500' },
  modalOverlay: { flex: 1, backgroundColor: '#00000080', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: 'white', borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '70%' },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#111' },
  modalItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#f9f9f9' },
  modalItemText: { fontSize: 16, color: '#333' },
});
