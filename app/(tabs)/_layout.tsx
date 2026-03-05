import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: "#1B5E20", // لون التاب المختارة (أخضر هدى)
        headerShown: false, // إخفاء العنوان العلوي التلقائي
      }}
    >
      {/* التاب الأولى: الرئيسية */}
      <Tabs.Screen
        name="index"
        options={{
          title: "الرئيسية",
          tabBarIcon: ({ color }) => (
            <Ionicons name="home" size={24} color={color} />
          ),
        }}
      />

      {/* التاب الثانية: المناسك (اللي كانت اكسبلور) */}
      <Tabs.Screen
        name="explore"
        options={{
          title: "المناسك",
          tabBarIcon: ({ color }) => (
            <Ionicons name="book" size={24} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
