import {
  View, Text, TouchableOpacity, ScrollView, StyleSheet,
  ActivityIndicator, TextInput, Modal, Alert, Clipboard,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { getAccessToken } from '../services/api';

const GREEN = '#1B5E3B';
const LIGHT = '#f0fdf4';
const API   = process.env.EXPO_PUBLIC_API_URL;

async function authFetch(path: string, opts: RequestInit = {}) {
  const token = await getAccessToken();
  return fetch(`${API}${path}`, {
    ...opts,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...(opts.headers ?? {}) },
  });
}

export default function GroupsScreen() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  const [groups,      setGroups]      = useState<any[]>([]);
  const [members,     setMembers]     = useState<any[]>([]);
  const [activeGroup, setActiveGroup] = useState<any>(null);
  const [loading,     setLoading]     = useState(true);
  const [showCreate,  setShowCreate]  = useState(false);
  const [showJoin,    setShowJoin]    = useState(false);
  const [groupName,   setGroupName]   = useState('');
  const [joinCode,    setJoinCode]    = useState('');

  const fetchGroups = useCallback(async () => {
    setLoading(true);
    try {
      const res  = await authFetch('/groups');
      const json = await res.json();
      const list = json.data ?? [];
      setGroups(list);
      if (list.length > 0 && !activeGroup) setActiveGroup(list[0]);
    } catch {}
    setLoading(false);
  }, []);

  const fetchMembers = useCallback(async (groupId: string) => {
    try {
      const res  = await authFetch(`/groups/${groupId}/members`);
      const json = await res.json();
      setMembers(json.data ?? []);
    } catch {}
  }, []);

  useEffect(() => { fetchGroups(); }, [fetchGroups]);
  useEffect(() => { if (activeGroup) fetchMembers(activeGroup.id); }, [activeGroup]);

  async function createGroup() {
    if (!groupName.trim()) return;
    try {
      const res  = await authFetch('/groups', { method: 'POST', body: JSON.stringify({ name: groupName }) });
      const json = await res.json();
      setShowCreate(false); setGroupName('');
      await fetchGroups();
      setActiveGroup(json.data);
    } catch { Alert.alert(lang === 'ar' ? 'خطأ' : 'Error', lang === 'ar' ? 'تعذر إنشاء المجموعة' : 'Failed to create group'); }
  }

  async function joinGroup() {
    if (!joinCode.trim()) return;
    try {
      const res = await authFetch('/groups/join', { method: 'POST', body: JSON.stringify({ code: joinCode }) });
      if (!res.ok) { Alert.alert(lang === 'ar' ? 'خطأ' : 'Error', lang === 'ar' ? 'الرمز غير صحيح' : 'Invalid code'); return; }
      setShowJoin(false); setJoinCode('');
      await fetchGroups();
    } catch { Alert.alert(lang === 'ar' ? 'خطأ' : 'Error', lang === 'ar' ? 'تعذر الانضمام' : 'Failed to join'); }
  }

  async function leaveGroup(groupId: string) {
    Alert.alert(lang === 'ar' ? 'مغادرة المجموعة' : 'Leave Group', lang === 'ar' ? 'هل أنت متأكد؟' : 'Are you sure?', [
      { text: lang === 'ar' ? 'إلغاء' : 'Cancel', style: 'cancel' },
      { text: lang === 'ar' ? 'مغادرة' : 'Leave', style: 'destructive', onPress: async () => {
        await authFetch(`/groups/${groupId}/leave`, { method: 'DELETE' });
        setActiveGroup(null); setMembers([]); fetchGroups();
      }},
    ]);
  }

  return (
    <SafeAreaView style={s.root}>
      <View style={s.header}>
        <Text style={s.title}>{t('tabs.groups')}</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TouchableOpacity style={s.iconBtn} onPress={() => setShowJoin(true)}>
            <Ionicons name="enter-outline" size={20} color={GREEN} />
          </TouchableOpacity>
          <TouchableOpacity style={s.iconBtn} onPress={() => setShowCreate(true)}>
            <Ionicons name="add" size={22} color={GREEN} />
          </TouchableOpacity>
        </View>
      </View>

      {loading ? <ActivityIndicator style={{ marginTop: 40 }} color={GREEN} /> : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>

          {groups.length === 0 ? (
            <View style={s.emptyBox}>
              <Ionicons name="people-outline" size={48} color="#cbd5e1" />
              <Text style={s.emptyTitle}>{lang === 'ar' ? 'لا توجد مجموعات' : 'No groups'}</Text>
              <Text style={s.emptyText}>{lang === 'ar' ? 'أنشئ مجموعة أو انضم بـ رمز' : 'Create a group or join with code'}</Text>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
                <TouchableOpacity style={s.emptyBtn} onPress={() => setShowCreate(true)}>
                  <Text style={s.emptyBtnText}>{lang === 'ar' ? 'إنشاء' : 'Create'}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[s.emptyBtn, { backgroundColor: '#f1f5f9' }]} onPress={() => setShowJoin(true)}>
                  <Text style={[s.emptyBtnText, { color: '#475569' }]}>{lang === 'ar' ? 'انضمام' : 'Join'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <>
              {/* Group Selector */}
              {groups.length > 1 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
                  {groups.map(g => (
                    <TouchableOpacity
                      key={g.id}
                      style={[s.groupTab, activeGroup?.id === g.id && s.groupTabActive]}
                      onPress={() => setActiveGroup(g)}
                    >
                      <Text style={[s.groupTabText, activeGroup?.id === g.id && { color: '#fff' }]}>{g.name}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}

              {/* Group Code Card */}
              {activeGroup && (
                <View style={s.codeCard}>
                  <Text style={s.codeLabel}>{lang === 'ar' ? 'رمز المجموعة' : 'Group Code'}</Text>
                  <Text style={s.codeValue}>{activeGroup.code}</Text>
                  <TouchableOpacity style={s.copyBtn} onPress={() => { Clipboard.setString(activeGroup.code); Alert.alert('', lang === 'ar' ? 'تم النسخ' : 'Copied'); }}>
                    <Ionicons name="copy-outline" size={15} color={GREEN} />
                    <Text style={s.copyText}>{lang === 'ar' ? 'نسخ' : 'Copy'}</Text>
                  </TouchableOpacity>
                </View>
              )}

              {/* Members */}
              <Text style={s.sectionTitle}>{t('group.members')} ({members.length})</Text>
              {members.map((m: any) => (
                <View key={m.id} style={s.memberCard}>
                  <View style={s.avatar}>
                    <Text style={s.avatarText}>{(m.name ?? (lang === 'ar' ? '؟' : '?'))[0]}</Text>
                    <View style={[s.dot, { backgroundColor: m.lat ? '#22c55e' : '#cbd5e1' }]} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.memberName}>{m.name ?? (lang === 'ar' ? 'مستخدم' : 'User')}</Text>
                    <Text style={s.memberSub}>{m.lat ? (lang === 'ar' ? 'موقعه معروف' : 'Location known') : (lang === 'ar' ? 'لا يوجد موقع' : 'No location')}</Text>
                  </View>
                  <Ionicons name="chevron-back" size={16} color="#cbd5e1" />
                </View>
              ))}

              {/* Leave */}
              {activeGroup && (
                <TouchableOpacity style={s.leaveBtn} onPress={() => leaveGroup(activeGroup.id)}>
                  <Ionicons name="exit-outline" size={16} color="#ef4444" />
                  <Text style={s.leaveText}>{lang === 'ar' ? 'مغادرة' : 'Leave'}</Text>
                </TouchableOpacity>
              )}
            </>
          )}
        </ScrollView>
      )}

      {/* Create Modal */}
      <Modal visible={showCreate} transparent animationType="slide">
        <View style={s.modalOverlay}>
          <View style={s.modal}>
            <Text style={s.modalTitle}>{lang === 'ar' ? 'إنشاء مجموعة' : 'Create Group'}</Text>
            <TextInput style={s.input} placeholder={lang === 'ar' ? 'اسم المجموعة' : 'Group name'} value={groupName} onChangeText={setGroupName} />
            <TouchableOpacity style={s.modalBtn} onPress={createGroup}>
              <Text style={s.modalBtnText}>{lang === 'ar' ? 'إنشاء' : 'Create'}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setShowCreate(false)}><Text style={s.cancelText}>{lang === 'ar' ? 'إلغاء' : 'Cancel'}</Text></TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Join Modal */}
      <Modal visible={showJoin} transparent animationType="slide">
        <View style={s.modalOverlay}>
          <View style={s.modal}>
            <Text style={s.modalTitle}>{lang === 'ar' ? 'الانضمام لمجموعة' : 'Join Group'}</Text>
            <TextInput style={s.input} placeholder={lang === 'ar' ? 'أدخل رمز المجموعة' : 'Enter group code'} value={joinCode} onChangeText={setJoinCode} autoCapitalize="characters" />
            <TouchableOpacity style={s.modalBtn} onPress={joinGroup}>
              <Text style={s.modalBtnText}>{lang === 'ar' ? 'انضمام' : 'Join'}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setShowJoin(false)}><Text style={s.cancelText}>{lang === 'ar' ? 'إلغاء' : 'Cancel'}</Text></TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root:         { flex: 1, backgroundColor: '#f8fafc' },
  header:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  title:        { fontSize: 20, fontWeight: '800', color: '#1e293b' },
  iconBtn:      { width: 36, height: 36, borderRadius: 10, backgroundColor: LIGHT, alignItems: 'center', justifyContent: 'center' },
  emptyBox:     { alignItems: 'center', paddingVertical: 60 },
  emptyTitle:   { fontSize: 17, fontWeight: '700', color: '#1e293b', marginTop: 14 },
  emptyText:    { fontSize: 13, color: '#94a3b8', marginTop: 6 },
  emptyBtn:     { backgroundColor: GREEN, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 12 },
  emptyBtnText: { color: '#fff', fontWeight: '700' },
  groupTab:     { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: '#f1f5f9', marginRight: 8 },
  groupTabActive: { backgroundColor: GREEN },
  groupTabText: { fontSize: 13, fontWeight: '600', color: '#475569' },
  codeCard:     { backgroundColor: '#fff', borderRadius: 16, padding: 20, alignItems: 'center', marginBottom: 16, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 8, elevation: 2 },
  codeLabel:    { fontSize: 12, color: '#94a3b8', marginBottom: 6 },
  codeValue:    { fontSize: 34, fontWeight: '800', color: GREEN, letterSpacing: 5, marginBottom: 12 },
  copyBtn:      { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: LIGHT, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10 },
  copyText:     { color: GREEN, fontWeight: '600', fontSize: 13 },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: '#94a3b8', marginBottom: 10 },
  memberCard:   { backgroundColor: '#fff', borderRadius: 14, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10, shadowColor: '#000', shadowOpacity: 0.03, shadowRadius: 6, elevation: 1 },
  avatar:       { width: 44, height: 44, borderRadius: 22, backgroundColor: LIGHT, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  avatarText:   { color: GREEN, fontWeight: '700', fontSize: 18 },
  dot:          { position: 'absolute', bottom: 1, right: 1, width: 11, height: 11, borderRadius: 6, borderWidth: 2, borderColor: '#fff' },
  memberName:   { fontSize: 14, fontWeight: '600', color: '#1e293b' },
  memberSub:    { fontSize: 12, color: '#94a3b8', marginTop: 2 },
  leaveBtn:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#fff1f2', borderRadius: 14, padding: 14, marginTop: 8 },
  leaveText:    { color: '#ef4444', fontWeight: '700' },
  modalOverlay: { flex: 1, backgroundColor: '#00000060', justifyContent: 'flex-end' },
  modal:        { backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, gap: 12 },
  modalTitle:   { fontSize: 18, fontWeight: '800', color: '#1e293b', textAlign: 'center' },
  input:        { borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 12, padding: 14, fontSize: 15, textAlign: 'right' },
  modalBtn:     { backgroundColor: GREEN, borderRadius: 12, padding: 14, alignItems: 'center' },
  modalBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  cancelText:   { textAlign: 'center', color: '#94a3b8', paddingVertical: 8 },
});
