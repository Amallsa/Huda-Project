import './global.css';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { View, ActivityIndicator, DeviceEventEmitter } from 'react-native';
import { useEffect, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { initI18n } from './src/i18n/i18n';
import { useTranslation } from 'react-i18next';

import AuthNavigator    from './src/screens/auth/AuthNavigator';
import HomeScreen       from './src/screens/HomeScreen';
import NavigationScreen from './src/screens/NavigationScreen';
import GroupsScreen     from './src/screens/GroupsScreen';
import GroupScreen      from './src/screens/GroupScreen';
import ProfileScreen    from './src/screens/ProfileScreen';
import ARNavigationScreen from './src/screens/ARNavigationScreen';
import ARScreen         from './src/screens/ARScreen';
import EmergencyScreen  from './src/screens/EmergencyScreen';
import MapScreen        from './src/screens/MapScreen';

export type RootStackParamList = {
  Main: undefined;
  ARNavigation: undefined;
  AR: undefined;
  Emergency: undefined;
  Group: undefined;
  Map: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab   = createBottomTabNavigator();

function MainTabs() {
  const { t } = useTranslation();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarStyle: { backgroundColor: '#fff', borderTopColor: '#f1f5f9', height: 62, paddingBottom: 8, paddingTop: 6 },
        tabBarActiveTintColor: '#1B5E3B',
        tabBarInactiveTintColor: '#94a3b8',
        tabBarIcon: ({ focused, color, size }) => {
          const icons: Record<string, keyof typeof Ionicons.glyphMap> = {
            Home:       focused ? 'home'       : 'home-outline',
            Navigation: focused ? 'map'        : 'map-outline',
            Groups:     focused ? 'people'     : 'people-outline',
            Profile:    focused ? 'person'     : 'person-outline',
          };
          return <Ionicons name={icons[route.name] ?? 'ellipse'} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Home"       component={HomeScreen}       options={{ title: t('tabs.home') }} />
      <Tab.Screen name="Navigation" component={NavigationScreen} options={{ title: t('tabs.navigation') }} />
      <Tab.Screen name="Groups"     component={GroupsScreen}     options={{ title: t('tabs.groups') }} />
      <Tab.Screen name="Profile"    component={ProfileScreen}    options={{ title: t('tabs.profile') }} />
    </Tab.Navigator>
  );
}

export default function App() {
  const [i18nReady, setI18nReady] = useState(false);
  const [authed, setAuthed]       = useState(false);

  useEffect(() => {
    initI18n().then(() => setI18nReady(true));
    const sub = DeviceEventEmitter.addListener('logout', () => setAuthed(false));
    return () => sub.remove();
  }, []);

  if (!i18nReady) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff' }}>
        <ActivityIndicator size="large" color="#1B5E3B" />
      </View>
    );
  }

  if (!authed) {
    return (
      <SafeAreaProvider>
        <AuthNavigator onAuthenticated={() => setAuthed(true)} />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          <Stack.Screen name="Main"         component={MainTabs} />
          <Stack.Screen name="ARNavigation" component={ARNavigationScreen} />
          <Stack.Screen name="AR"           component={ARScreen} />
          <Stack.Screen name="Emergency"    component={EmergencyScreen} />
          <Stack.Screen name="Group"        component={GroupScreen} />
          <Stack.Screen name="Map"          component={MapScreen} />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
