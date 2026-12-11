import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "@/src/auth";
import { makeStyles, useTheme } from "@/src/theme";

export default function AuthCallback() {
  const s = useStyles();
  const { colors } = useTheme();
  const { completeOAuth } = useAuth();
  const router = useRouter();
  const { ticket } = useLocalSearchParams<{ ticket?: string }>();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!ticket) {
      router.replace({ pathname: "/login", params: { oauth_error: "failed" } });
      return;
    }

    completeOAuth(ticket)
      .then(() => router.replace("/(tabs)"))
      .catch(() => router.replace({ pathname: "/login", params: { oauth_error: "failed" } }));
  }, [completeOAuth, router, ticket]);

  return (
    <SafeAreaView style={s.screen}>
      <View style={s.card}>
        <ActivityIndicator color={colors.brandPrimary} />
        <Text style={s.message}>Concluindo seu login...</Text>
      </View>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.surfaceSecondary, justifyContent: "center", padding: 16 },
  card: { backgroundColor: c.surface, borderRadius: 20, padding: 24, gap: 14, alignItems: "center", borderWidth: 1, borderColor: c.border },
  message: { fontSize: 15, color: c.onSurface },
}));
