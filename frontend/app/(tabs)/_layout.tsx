import Ionicons from "@react-native-vector-icons/ionicons";
import { Redirect, Tabs } from "expo-router";
import type { ColorValue } from "react-native";

import { useAuth } from "@/src/auth";
import { useTheme } from "@/src/theme";

const tab = (title: string, icon: "home" | "paw" | "people" | "calendar" | "menu") => ({
  title,
  tabBarButtonTestID: `tab-${icon}`,
  tabBarIcon: ({ color, size }: { color: ColorValue; size: number }) => <Ionicons name={icon} color={color} size={size} />,
});

export default function TabsLayout() {
  const { user, loading } = useAuth();
  const { colors } = useTheme();
  if (!loading && !user) return <Redirect href="/login" />;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.brandPrimary,
        tabBarInactiveTintColor: colors.onSurfaceTertiary,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
      }}
    >
      <Tabs.Screen name="index" options={tab("Início", "home")} />
      <Tabs.Screen name="appointments" options={tab("Agenda", "calendar")} />
      <Tabs.Screen name="pets" options={tab("Pets", "paw")} />
      <Tabs.Screen name="tutors" options={tab("Tutores", "people")} />
      <Tabs.Screen name="more" options={tab("Mais", "menu")} />
    </Tabs>
  );
}
