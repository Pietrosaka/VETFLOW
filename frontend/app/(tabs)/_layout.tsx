import Ionicons from "@react-native-vector-icons/ionicons";
import { Redirect, Tabs } from "expo-router";
import { Platform, useWindowDimensions, type ColorValue } from "react-native";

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
  const { width } = useWindowDimensions();
  const desktop = Platform.OS === "web" && width >= 900;
  if (!loading && !user) return <Redirect href="/login" />;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        animation: "fade",
        tabBarPosition: desktop ? "left" : "bottom",
        tabBarLabelPosition: desktop ? "beside-icon" : "below-icon",
        tabBarActiveTintColor: colors.brandPrimary,
        tabBarInactiveTintColor: colors.onSurfaceTertiary,
        tabBarItemStyle: desktop ? { flexDirection: "row", justifyContent: "flex-start", paddingHorizontal: 18 } : undefined,
        tabBarIconStyle: desktop ? { marginRight: 10 } : undefined,
        tabBarLabelStyle: desktop ? { fontSize: 14, fontWeight: "600" } : undefined,
        tabBarStyle: desktop
          ? { width: 190, minWidth: 190, backgroundColor: colors.surface, borderRightColor: colors.border, borderRightWidth: 1, borderTopWidth: 0, paddingVertical: 20 }
          : { backgroundColor: colors.surface, borderTopColor: colors.border },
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
