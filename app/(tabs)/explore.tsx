import { Ionicons } from "@expo/vector-icons";
import React from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

export default function ExploreScreen() {
  return (
    <ScrollView style={styles.container}>
      {/* عنوان الصفحة */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>دليل المناسك</Text>
        <Text style={styles.headerSubtitle}>
          رحلتك خطوة بخطوة في رحاب الإيمان
        </Text>
      </View>

      {/* قائمة الخطوات */}
      <View style={styles.listContainer}>
        <StepItem icon="water-outline" title="الإحرام" time="بداية الرحلة" />
        <StepItem icon="walk-outline" title="الطواف" time="7 أشواط" />
        <StepItem icon="repeat-outline" title="السعي" time="7 أشواط" />
        <StepItem icon="sunny-outline" title="يوم عرفة" time="9 ذو الحجة" />
        <StepItem icon="moon-outline" title="المزدلفة" time="ليلة النحر" />
      </View>
    </ScrollView>
  );
}

// مكون فرعي لكل خطوة في المناسك
function StepItem({ icon, title, time }: any) {
  return (
    <TouchableOpacity style={styles.stepCard}>
      <View style={styles.stepContent}>
        <Text style={styles.stepTitle}>{title}</Text>
        <Text style={styles.stepTime}>{time}</Text>
      </View>
      <View style={styles.iconCircle}>
        <Ionicons name={icon} size={24} color="#1B5E20" />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8F9FA",
  },
  header: {
    padding: 30,
    paddingTop: 60,
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#EEE",
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#1B5E20",
    textAlign: "right",
  },
  headerSubtitle: {
    fontSize: 14,
    color: "#666",
    textAlign: "right",
    marginTop: 5,
  },
  listContainer: {
    padding: 20,
  },
  stepCard: {
    backgroundColor: "#FFF",
    flexDirection: "row",
    padding: 15,
    borderRadius: 15,
    marginBottom: 12,
    alignItems: "center",
    justifyContent: "flex-end",
    shadowColor: "#000",
    shadowOpacity: 0.05,
    elevation: 2,
  },
  stepContent: {
    marginRight: 15,
    alignItems: "flex-end",
  },
  stepTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#2C3E50",
  },
  stepTime: {
    fontSize: 12,
    color: "#1B5E20",
    marginTop: 2,
  },
  iconCircle: {
    width: 45,
    height: 45,
    borderRadius: 22.5,
    backgroundColor: "#E8F5E9",
    justifyContent: "center",
    alignItems: "center",
  },
});
