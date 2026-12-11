import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Platform, Pressable, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { LOGIN, REGISTER } from "@/constants/testIds";
import { BACKEND_URL } from "@/src/api";
import { useAuth } from "@/src/auth";
import { makeStyles, useTheme } from "@/src/theme";

export default function Login() {
  const s = useStyles();
  const { colors } = useTheme();
  const { login, register } = useAuth();
  const router = useRouter();
  const { oauth_error } = useLocalSearchParams<{ oauth_error?: string }>();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const isLogin = mode === "login";
  const oauthMessages: Record<string, string> = {
    account_exists: "Este e-mail já possui uma conta. Entre com o método usado no cadastro.",
    cancelled: "O login foi cancelado.",
    email_unverified: "A conta do provedor não forneceu um e-mail válido para o login.",
    expired: "A tentativa de login expirou. Tente novamente.",
    failed: "Não foi possível entrar com essa conta. Tente novamente.",
    not_configured: "O login social ainda não foi configurado no servidor.",
  };
  const displayedError = error || (oauth_error ? oauthMessages[oauth_error] ?? oauthMessages.failed : "");

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      if (isLogin) await login(email, password);
      else await register(name, email, password);
      router.replace("/(tabs)");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao entrar");
    } finally {
      setBusy(false);
    }
  };

  const startSocialLogin = (provider: "google" | "microsoft") => {
    if (Platform.OS === "web") {
      window.location.assign(`${BACKEND_URL}/api/auth/oauth/${provider}/start`);
    }
  };

  return (
    <SafeAreaView style={s.screen}>
      <View style={s.card}>
        <Text style={s.title}>VetFlow</Text>
        <Text style={s.sub}>Sua clínica veterinária, organizada.</Text>
        <View style={s.tabs}>
          {(["login", "register"] as const).map((m) => (
            <Pressable key={m} testID={`auth-tab-${m}`} style={[s.tab, mode === m && s.tabOn]} onPress={() => setMode(m)}>
              <Text style={[s.tabTxt, mode === m && s.tabTxtOn]}>{m === "login" ? "Entrar" : "Criar conta"}</Text>
            </Pressable>
          ))}
        </View>
        {!isLogin && (
          <TextInput testID={REGISTER.nameInput} style={s.input} placeholder="Nome" placeholderTextColor={colors.onSurfaceTertiary} value={name} onChangeText={setName} />
        )}
        <TextInput testID={isLogin ? LOGIN.emailInput : REGISTER.emailInput} style={s.input} placeholder="E-mail" placeholderTextColor={colors.onSurfaceTertiary} autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
        <TextInput testID={isLogin ? LOGIN.passwordInput : REGISTER.passwordInput} style={s.input} placeholder="Senha" placeholderTextColor={colors.onSurfaceTertiary} secureTextEntry value={password} onChangeText={setPassword} />
        {isLogin && (
          <Pressable onPress={() => router.push("/forgot-password")} style={s.forgotLink}>
            <Text style={s.linkText}>Esqueci minha senha</Text>
          </Pressable>
        )}
        {!!displayedError && <Text style={s.error}>{displayedError}</Text>}
        <Pressable testID={isLogin ? LOGIN.submitButton : REGISTER.submitButton} style={s.btn} onPress={submit} disabled={busy}>
          {busy ? <ActivityIndicator color={colors.onBrandPrimary} /> : <Text style={s.btnTxt}>{isLogin ? "Entrar" : "Criar conta"}</Text>}
        </Pressable>
        {isLogin && Platform.OS === "web" && (
          <>
            <View style={s.divider}><Text style={s.dividerText}>ou continue com</Text></View>
            <Pressable style={s.socialBtn} onPress={() => startSocialLogin("google")} disabled={busy}>
              <Text style={s.socialTxt}>Continuar com Google</Text>
            </Pressable>
            <Pressable style={s.socialBtn} onPress={() => startSocialLogin("microsoft")} disabled={busy}>
              <Text style={s.socialTxt}>Continuar com Microsoft</Text>
            </Pressable>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.surfaceSecondary, justifyContent: "center", padding: 16 },
  card: { backgroundColor: c.surface, borderRadius: 20, padding: 24, gap: 12, borderWidth: 1, borderColor: c.border },
  title: { fontSize: 24, fontWeight: "700", color: c.brandPrimary },
  sub: { fontSize: 14, color: c.onSurfaceTertiary, marginBottom: 8 },
  tabs: { flexDirection: "row", backgroundColor: c.surfaceTertiary, borderRadius: 12, padding: 4 },
  tab: { flex: 1, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 10 },
  tabOn: { backgroundColor: c.surface },
  tabTxt: { color: c.onSurfaceTertiary, fontSize: 14 },
  tabTxtOn: { color: c.onSurface, fontWeight: "600" },
  input: { height: 52, borderRadius: 12, backgroundColor: c.surfaceTertiary, paddingHorizontal: 16, fontSize: 16, color: c.onSurface },
  error: { color: c.error, fontSize: 14 },
  btn: { height: 56, borderRadius: 12, backgroundColor: c.brandPrimary, alignItems: "center", justifyContent: "center" },
  btnTxt: { color: c.onBrandPrimary, fontSize: 16, fontWeight: "600" },
  forgotLink: { alignSelf: "flex-end", paddingVertical: 2 },
  linkText: { color: c.brandPrimary, fontSize: 14, fontWeight: "600" },
  divider: { alignItems: "center", marginVertical: 4 },
  dividerText: { color: c.onSurfaceTertiary, fontSize: 13 },
  socialBtn: { height: 50, borderRadius: 12, borderWidth: 1, borderColor: c.border, alignItems: "center", justifyContent: "center" },
  socialTxt: { color: c.onSurface, fontSize: 15, fontWeight: "600" },
}));
