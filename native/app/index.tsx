import '../global.css';
import { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { I18nManager } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import SplashScreen from '../src/screens/SplashScreen';
import HomeScreen from '../src/screens/HomeScreen';
import NavigationScreen from '../src/screens/NavigationScreen';
import ARNavigationScreen from '../src/screens/ARNavigationScreen';
import GroupsScreen from '../src/screens/GroupsScreen';
import EmergencyScreen from '../src/screens/EmergencyScreen';
import ProfileScreen from '../src/screens/ProfileScreen';

export type RootStackParamList = {
  Splash: undefined;
  Main: undefined;
  ARNavigation: undefined;
  Emergency: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator();

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarStyle: {
          backgroundColor: '#1B4D3E',
          borderTopColor: '#C9A227',
          borderTopWidth: 1,
          height: 60,
          paddingBottom: 8,
        },
        tabBarActiveTintColor: '#C9A227',
        tabBarInactiveTintColor: '#ffffff80',
        tabBarIcon: ({ focused, color, size }) => {
          const icons: Record<string, keyof typeof Ionicons.glyphMap> = {
            Home: focused ? 'home' : 'home-outline',
            Navigation: focused ? 'map' : 'map-outline',
            Groups: focused ? 'people' : 'people-outline',
            Profile: focused ? 'person' : 'person-outline',
          };
          return <Ionicons name={icons[route.name] ?? 'ellipse'} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: 'الرئيسية' }} />
      <Tab.Screen name="Navigation" component={NavigationScreen} options={{ title: 'التنقل' }} />
      <Tab.Screen name="Groups" component={GroupsScreen} options={{ title: 'المجموعات' }} />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: 'حسابي' }} />
    </Tab.Navigator>
  );
}

export default function App() {
  // Enable RTL for Arabic
  I18nManager.allowRTL(true);
  I18nManager.forceRTL(true);

  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          <Stack.Screen name="Splash" component={SplashScreen} />
          <Stack.Screen name="Main" component={MainTabs} />
          <Stack.Screen name="ARNavigation" component={ARNavigationScreen} />
          <Stack.Screen name="Emergency" component={EmergencyScreen} />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
