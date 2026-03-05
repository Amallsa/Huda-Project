import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking, // إضافة الربط بالخرائط
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text, // إضافة التمييز بين الأنظمة
  TouchableOpacity,
  View,
} from "react-native";

export default function HomeScreen() {
  const [locations, setLocations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchLocations = async () => {
      setLoading(true);
      const { data, error } = await supabase.from("locations").select("*");
      if (error) {
        setError(error.message);
      } else {
        setLocations(data || []);
      }
      setLoading(false);
    };
    fetchLocations();
  }, []);

  // دالة فتح الخريطة (وضعتها لكِ فوق الـ return مباشرة)
  const openMap = (lat: number, lng: number, label: string) => {
    const scheme = Platform.OS === "ios" ? "maps:0,0?q=" : "geo:0,0?q=";
    const latLng = `${lat},${lng}`;
    const url =
      Platform.OS === "ios"
        ? `${scheme}${label}@${latLng}`
        : `${scheme}${latLng}(${label})`;
    Linking.openURL(url);
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.welcomeText}>مرحباً بك في هدى</Text>
          <Text style={styles.subWelcome}>
            اضغط على الموقع للذهاب إليه في الخريطة
          </Text>
        </View>

        <View style={styles.content}>
          <Text style={styles.sectionTitle}>المواقع المتاحة حالياً</Text>

          {loading ? (
            <ActivityIndicator
              size="large"
              color="#1B5E20"
              style={{ marginTop: 20 }}
            />
          ) : error ? (
            <Text style={styles.errorText}>حدث خطأ: {error}</Text>
          ) : (
            // هذا هو الجزء الذي سألتِ عنه (استخدمنا TouchableOpacity بدلاً من View)
            locations.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={styles.locationCard}
                onPress={() => openMap(item.lat, item.lng, item.name)}
                activeOpacity={0.7}
              >
                <View style={styles.iconBox}>
                  <Ionicons name="location" size={24} color="#1B5E20" />
                </View>
                <View style={styles.cardInfo}>
                  <Text style={styles.locationName}>{item.name}</Text>
                  <Text style={styles.locationType}>{item.type}</Text>
                  <Text style={styles.tapToOpen}>اضغط لفتح الخريطة 📍</Text>
                </View>
              </TouchableOpacity>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F5F7F9" },
  header: {
    backgroundColor: "#1B5E20",
    padding: 25,
    paddingTop: 50,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
  },
  welcomeText: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#FFF",
    textAlign: "right",
  },
  subWelcome: {
    fontSize: 13,
    color: "#E8F5E9",
    textAlign: "right",
    marginTop: 5,
  },
  content: { padding: 20 },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 15,
    textAlign: "right",
    color: "#2C3E50",
  },
  locationCard: {
    backgroundColor: "#FFF",
    flexDirection: "row-reverse",
    padding: 15,
    borderRadius: 15,
    marginBottom: 12,
    alignItems: "center",
    elevation: 3,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 2 },
  },
  iconBox: {
    width: 50,
    height: 50,
    backgroundColor: "#E8F5E9",
    borderRadius: 25,
    justifyContent: "center",
    alignItems: "center",
  },
  cardInfo: { flex: 1, marginRight: 15 },
  locationName: {
    fontSize: 16,
    fontWeight: "bold",
    textAlign: "right",
    color: "#1B5E20",
  },
  locationType: { fontSize: 12, color: "#7F8C8D", textAlign: "right" },
  tapToOpen: {
    fontSize: 11,
    color: "#1B5E20",
    textAlign: "right",
    marginTop: 5,
    fontWeight: "600",
  },
  errorText: { color: "red", textAlign: "center", marginTop: 20 },
});
