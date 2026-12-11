import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "@/src/auth";
import { makeStyles, useTheme } from "@/src/theme";

export default function ResetPassword() {
  const s = useStyles();
  const { colors } = useTheme();
  const { resetPassword } = useAuth();
  const router = useRouter();
  const { token } = useLocalSearchParams<{ token?: string }>();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError("");
    if (!token) {
      setError("Este link está incompleto. Solicite uma nova redefinição.");
      return;
    }
    if (password !== confirmation) {
      setError("As senhas não conferem.");
      return;
    }
    setBusy(true);
    try {
      setMessage(await resetPassword(token, password));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível redefinir a senha.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={s.screen}>
      <View style={s.card}>
        <Text style={s.title}>Criar nova senha</Text>
        <Text style={s.description}>Use pelo menos 8 caracteres.</Text>
        <TextInput
          style={s.input}
          placeholder="Nova senha"
          placeholderTextColor={colors.onSurfaceTertiary}
          secureTextEntry
          value={password}
          onChangeText={setPassword}
          editable={!busy && !message}
        />
        <TextInput
          style={s.input}
          placeholder="Confirme a nova senha"
          placeholderTextColor={colors.onSurfaceTertiary}
          secureTextEntry
          value={confirmation}
          onChangeText={setConfirmation}
          editable={!busy && !message}
        />
        {!!error && <Text style={s.error}>{error}</Text>}
        {!!message && <Text style={s.success}>{message}</Text>}
        {message ? (
          <Pressable style={s.btn} onPress={() => router.replace("/login")}>
            <Text style={s.btnTxt}>Ir para o login</Text>
          </Pressable>
        ) : (
          <Pressable style={s.btn} onPress={submit} disabled={busy || !password || !confirmation}>
            {busy ? <ActivityIndicator color={colors.onBrandPrimary} /> : <Text style={s.btnTxt}>Salvar nova senha</Text>}
          </Pressable>
        )}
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
}));
