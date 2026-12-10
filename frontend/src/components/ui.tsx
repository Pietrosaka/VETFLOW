import { useRouter } from "expo-router";
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View, type TextInputProps } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { ReactNode } from "react";

import { makeStyles, useTheme } from "@/src/theme";

export function Screen({ children }: { children: ReactNode }) {
  const s = useStyles();
  return <SafeAreaView style={s.screen} edges={["top"]}>{children}</SafeAreaView>;
}

export function PageHeader({ title, onBack, action }: { title: string; onBack?: () => void; action?: ReactNode }) {
  const s = useStyles();
  const router = useRouter();
  return (
    <View style={s.header}>
      <Pressable accessibilityRole="button" onPress={() => {
        if (onBack) onBack();
        else if (router.canGoBack()) router.back();
        else router.replace("/(tabs)");
      }} style={s.back}>
        <Text style={s.backText}>‹</Text>
      </Pressable>
      <Text style={s.title}>{title}</Text>
      <View style={s.headerAction}>{action}</View>
    </View>
  );
}

export function Field({ label, inputProps, value, onChangeText }: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  inputProps?: TextInputProps;
}) {
  const s = useStyles();
  const { colors } = useTheme();
  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        {...inputProps}
        value={value}
        onChangeText={onChangeText}
        placeholderTextColor={colors.onSurfaceTertiary}
        style={[s.input, inputProps?.multiline && s.multiline, inputProps?.style]}
      />
    </View>
  );
}

export function Choice({ label, value, options, onChange }: {
  label: string;
  value: string;
  options: { label: string; value: string }[];
  onChange: (value: string) => void;
}) {
  const s = useStyles();
  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.choices}>
        {options.map((option) => (
          <Pressable key={option.value} onPress={() => onChange(option.value)} style={[s.choice, value === option.value && s.choiceSelected]}>
            <Text style={[s.choiceText, value === option.value && s.choiceTextSelected]}>{option.label}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

export function Button({ label, onPress, disabled, secondary }: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
}) {
  const s = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[s.button, secondary && s.secondaryButton, disabled && s.disabledButton]}>
      {disabled ? <ActivityIndicator color={secondary ? colors.brandPrimary : colors.onBrandPrimary} /> : <Text style={[s.buttonText, secondary && s.secondaryButtonText]}>{label}</Text>}
    </Pressable>
  );
}

export function Card({ children, onPress }: { children: ReactNode; onPress?: () => void }) {
  const s = useStyles();
  if (onPress) return <Pressable onPress={onPress} style={s.card}>{children}</Pressable>;
  return <View style={s.card}>{children}</View>;
}

export function BodyText({ children, muted }: { children: ReactNode; muted?: boolean }) {
  const s = useStyles();
  return <Text style={[s.body, muted && s.muted]}>{children}</Text>;
}

export function useUiStyles() {
  return useStyles();
}

const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.surface },
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  back: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: c.surfaceSecondary },
  backText: { color: c.brandPrimary, fontSize: 30, lineHeight: 34, marginTop: -4 },
  title: { flex: 1, fontSize: 22, fontWeight: "700", color: c.onSurface },
  headerAction: { minWidth: 40, alignItems: "flex-end" },
  field: { gap: 6 },
  label: { fontSize: 13, fontWeight: "600", color: c.onSurface },
  input: { minHeight: 48, borderRadius: 12, backgroundColor: c.surfaceTertiary, paddingHorizontal: 14, color: c.onSurface, fontSize: 15 },
  multiline: { minHeight: 88, paddingTop: 12, textAlignVertical: "top" },
  choices: { gap: 8, paddingVertical: 4 },
  choice: { paddingHorizontal: 14, height: 38, borderRadius: 999, alignItems: "center", justifyContent: "center", backgroundColor: c.surfaceTertiary, borderWidth: 1, borderColor: c.border },
  choiceSelected: { backgroundColor: c.brandPrimary, borderColor: c.brandPrimary, shadowColor: c.brandPrimary, shadowOpacity: 0.12, shadowRadius: 4, elevation: 2 },
  choiceText: { color: c.onSurfaceTertiary, fontSize: 13 },
  choiceTextSelected: { color: c.onBrandPrimary, fontWeight: "600" },
  button: { minHeight: 48, borderRadius: 12, backgroundColor: c.brandPrimary, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
  buttonText: { color: c.onBrandPrimary, fontWeight: "700", fontSize: 15 },
  secondaryButton: { backgroundColor: c.surfaceSecondary, borderWidth: 1, borderColor: c.border },
  secondaryButtonText: { color: c.brandPrimary },
  disabledButton: { opacity: 0.65 },
  card: { padding: 14, borderRadius: 14, backgroundColor: c.surfaceSecondary, borderWidth: 1, borderColor: c.border, borderLeftWidth: 3, borderLeftColor: c.brandPrimary, gap: 6 },
  body: { color: c.onSurface, fontSize: 14, lineHeight: 20 },
  muted: { color: c.onSurfaceTertiary },
}));
