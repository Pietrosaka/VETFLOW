import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ActivityIndicator, ScrollView, Text, View } from "react-native";

import { api } from "@/src/api";
import { Button, Choice, Field, PageHeader, Screen } from "@/src/components/ui";
import { makeStyles } from "@/src/theme";
import { useThemePreference } from "@/src/theme-preference";
import { formatBrazilianPhone } from "@/src/utils/phone";

type Settings = {
  clinic_name: string;
  vet_name: string;
  phone: string;
  whatsapp: string;
  address: string;
  open_hours: string;
  timezone: string;
  reminder_window_start: string;
  reminder_window_end: string;
};

export default function SettingsPage() {
  const s = useStyles();
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [themeMessage, setThemeMessage] = useState("");
  const { preference, setPreference } = useThemePreference();
  const [formValues, setFormValues] = useState({
    clinic_name: "", vet_name: "", phone: "", whatsapp: "", address: "", open_hours: "",
    timezone: "America/Sao_Paulo", reminder_window_start: "09:00", reminder_window_end: "20:00",
  });
  const [formDirty, setFormDirty] = useState(false);
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["settings"], queryFn: () => api<Settings>("/settings") });
  const form = formDirty ? formValues : {
    clinic_name: data?.clinic_name ?? "",
    vet_name: data?.vet_name ?? "",
    phone: formatBrazilianPhone(data?.phone ?? ""),
    whatsapp: formatBrazilianPhone(data?.whatsapp ?? ""),
    address: data?.address ?? "",
    open_hours: data?.open_hours ?? "",
    timezone: data?.timezone ?? "America/Sao_Paulo",
    reminder_window_start: data?.reminder_window_start ?? "09:00",
    reminder_window_end: data?.reminder_window_end ?? "20:00",
  };
  const set = (key: keyof typeof formValues, value: string) => {
    setFormDirty(true);
    setFormValues((current) => ({ ...(formDirty ? current : form), [key]: value }));
  };
  const changeTheme = async (value: string) => {
    if (value !== "system" && value !== "light" && value !== "dark") return;
    setThemeMessage("");
    try {
      await setPreference(value);
      setThemeMessage("Tema atualizado e salvo neste dispositivo.");
    } catch (e) {
      setThemeMessage(e instanceof Error ? e.message : "Não foi possível salvar o tema.");
    }
  };
  const save = async () => {
    setBusy(true);
    setMessage("");
    try {
      await api("/settings", {
        method: "PUT",
        body: {
          ...form,
        },
      });
      setFormDirty(false);
      await client.invalidateQueries({ queryKey: ["settings"] });
      setMessage("Configurações salvas.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Não foi possível salvar as configurações.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <PageHeader title="Clínica" />
      <ScrollView contentContainerStyle={s.form}>
        <View style={s.themeCard}>
          <Text style={s.groupTitle}>Aparência do aplicativo</Text>
          <Choice
            label="Tema"
            value={preference}
            options={[
              { label: "Sistema", value: "system" },
              { label: "Claro", value: "light" },
              { label: "Escuro", value: "dark" },
            ]}
            onChange={(value) => { void changeTheme(value); }}
          />
          <Text style={s.hint}>A escolha fica salva neste dispositivo.</Text>
          {!!themeMessage && <Text style={themeMessage.startsWith("Tema") ? s.success : s.error}>{themeMessage}</Text>}
        </View>
        {isLoading ? <ActivityIndicator style={{ marginTop: 24 }} /> : isError ? (
          <Text onPress={() => refetch()} style={s.error}>Falha ao carregar os dados da clínica. Toque para tentar novamente.</Text>
        ) : <>
          <Field label="Nome da clínica" value={form.clinic_name} onChangeText={(v) => set("clinic_name", v)} />
          <Field label="Nome do(a) veterinário(a)" value={form.vet_name} onChangeText={(v) => set("vet_name", v)} />
          <Field label="Telefone" value={form.phone} onChangeText={(v) => set("phone", formatBrazilianPhone(v))} inputProps={{ keyboardType: "phone-pad", maxLength: 15, placeholder: "(11) 99999-9999" }} />
          <Field label="WhatsApp" value={form.whatsapp} onChangeText={(v) => set("whatsapp", formatBrazilianPhone(v))} inputProps={{ keyboardType: "phone-pad", maxLength: 15, placeholder: "(11) 99999-9999" }} />
          <Field label="Endereço" value={form.address} onChangeText={(v) => set("address", v)} />
          <Field label="Horário de atendimento" value={form.open_hours} onChangeText={(v) => set("open_hours", v)} />
          <View style={s.reminderSettings}>
            <Text style={s.groupTitle}>Lembretes por WhatsApp</Text>
            <Choice
              label="Fuso horário da clínica"
              value={form.timezone}
              options={[
                { label: "Brasília / São Paulo", value: "America/Sao_Paulo" },
                { label: "Manaus", value: "America/Manaus" },
                { label: "Belém", value: "America/Belem" },
                { label: "Cuiabá", value: "America/Cuiaba" },
                { label: "Rio Branco", value: "America/Rio_Branco" },
              ]}
              onChange={(v) => set("timezone", v)}
            />
            <View style={s.windowRow}>
              <View style={s.windowField}><Field label="Início permitido" value={form.reminder_window_start} onChangeText={(v) => set("reminder_window_start", v)} inputProps={{ placeholder: "09:00", maxLength: 5 }} /></View>
              <View style={s.windowField}><Field label="Fim permitido" value={form.reminder_window_end} onChangeText={(v) => set("reminder_window_end", v)} inputProps={{ placeholder: "20:00", maxLength: 5 }} /></View>
            </View>
            <Text style={s.hint}>Os horários usam o fuso selecionado. Se o lembrete vencer fora desta janela, ele será enviado na próxima abertura, se ainda houver pelo menos 10 horas até a consulta.</Text>
          </View>
          {!!message && <Text style={message.includes("salvas") ? s.success : s.error}>{message}</Text>}
          <Button label="Salvar configurações" onPress={save} disabled={busy} />
        </>}
      </ScrollView>
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  form: { padding: 16, gap: 16, paddingBottom: 36 },
  themeCard: { padding: 14, gap: 8, borderRadius: 14, backgroundColor: c.brandTertiary, borderWidth: 1, borderColor: c.border },
  reminderSettings: { padding: 14, gap: 10, borderRadius: 14, backgroundColor: c.surfaceSecondary, borderWidth: 1, borderColor: c.border },
  windowRow: { flexDirection: "row", gap: 12 },
  windowField: { flex: 1 },
  groupTitle: { color: c.onBrandTertiary, fontSize: 16, fontWeight: "700" },
  hint: { color: c.onBrandTertiary, fontSize: 12 },
  error: { color: c.error, padding: 16 },
  success: { color: c.brandPrimary, padding: 8, fontWeight: "600" },
}));
