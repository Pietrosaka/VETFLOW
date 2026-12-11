import { useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "@/src/auth";
import { makeStyles, useTheme } from "@/src/theme";

export default function ForgotPassword() {
  const s = useStyles();
  const { colors } = useTheme();
  const { requestPasswordReset } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      setMessage(await requestPasswordReset(email));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível solicitar a redefinição.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={s.screen}>
      <View style={s.card}>
        <Text style={s.title}>Recuperar senha</Text>
        <Text style={s.description}>Informe o e-mail da sua conta para receber um link de redefinição.</Text>
        <TextInput
          style={s.input}
          placeholder="E-mail"
          placeholderTextColor={colors.onSurfaceTertiary}
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
          editable={!busy && !message}
        />
        {!!error && <Text style={s.error}>{error}</Text>}
        {!!message && <Text style={s.success}>{message}</Text>}
        {!message && (
          <Pressable style={s.btn} onPress={submit} disabled={busy || !email.trim()}>
            {busy ? <ActivityIndicator color={colors.onBrandPrimary} /> : <Text style={s.btnTxt}>Enviar link</Text>}
          </Pressable>
        )}
        <Pressable onPress={() => router.replace("/login")} style={s.backBtn}>
          <Text style={s.backText}>Voltar para entrar</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.surfaceSecondary, justifyContent: "center", padding: 16 },
  card: { backgroundColor: c.surface, borderRadius: 20, padding: 24, gap: 14, borderWidth: 1, borderColor: c.border },
  title: { fontSize: 24, fontWeight: "700", color: c.brandPrimary },
  description: { fontSize: 14, lineHeight: 20, color: c.onSurfaceTertiary },
  input: { height: 52, borderRadius: 12, backgroundColor: c.surfaceTertiary, paddingHorizontal: 16, fontSize: 16, color: c.onSurface },
  error: { color: c.error, fontSize: 14 },
  success: { color: c.success, fontSize: 14, lineHeight: 20 },
  btn: { height: 56, borderRadius: 12, backgroundColor: c.brandPrimary, alignItems: "center", justifyContent: "center" },
  btnTxt: { color: c.onBrandPrimary, fontSize: 16, fontWeight: "600" },
  backBtn: { alignItems: "center", padding: 8 },
  backText: { color: c.brandPrimary, fontSize: 14, fontWeight: "600" },
}));
