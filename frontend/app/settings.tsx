import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ActivityIndicator, ScrollView, Text } from "react-native";

import { api } from "@/src/api";
import { Button, Field, PageHeader, Screen } from "@/src/components/ui";
import { makeStyles } from "@/src/theme";

type Settings = {
  clinic_name: string;
  vet_name: string;
  phone: string;
  whatsapp: string;
  address: string;
  open_hours: string;
  default_duration: number;
  default_price?: number;
};

export default function SettingsPage() {
  const s = useStyles();
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [formValues, setFormValues] = useState({
    clinic_name: "", vet_name: "", phone: "", whatsapp: "", address: "", open_hours: "", default_duration: "30", default_price: "",
  });
  const [formDirty, setFormDirty] = useState(false);
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["settings"], queryFn: () => api<Settings>("/settings") });
  const form = formDirty ? formValues : {
    clinic_name: data?.clinic_name ?? "",
    vet_name: data?.vet_name ?? "",
    phone: data?.phone ?? "",
    whatsapp: data?.whatsapp ?? "",
    address: data?.address ?? "",
    open_hours: data?.open_hours ?? "",
    default_duration: String(data?.default_duration ?? 30),
    default_price: data?.default_price == null ? "" : String(data.default_price),
  };
  const set = (key: keyof typeof formValues, value: string) => {
    setFormDirty(true);
    setFormValues((current) => ({ ...current, [key]: value }));
  };
  const save = async () => {
    setBusy(true);
    setMessage("");
    try {
      await api("/settings", {
        method: "PUT",
        body: {
          ...form,
          default_duration: Number(form.default_duration) || 30,
          default_price: form.default_price ? Number(form.default_price.replace(",", ".")) : null,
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
      {isLoading ? <ActivityIndicator style={{ marginTop: 40 }} /> : isError ? (
        <Text onPress={() => refetch()} style={s.error}>Falha ao carregar. Toque para tentar novamente.</Text>
      ) : (
        <ScrollView contentContainerStyle={s.form}>
          <Field label="Nome da clínica" value={form.clinic_name} onChangeText={(v) => set("clinic_name", v)} />
          <Field label="Nome do(a) veterinário(a)" value={form.vet_name} onChangeText={(v) => set("vet_name", v)} />
          <Field label="Telefone" value={form.phone} onChangeText={(v) => set("phone", v)} inputProps={{ keyboardType: "phone-pad" }} />
          <Field label="WhatsApp" value={form.whatsapp} onChangeText={(v) => set("whatsapp", v)} inputProps={{ keyboardType: "phone-pad" }} />
          <Field label="Endereço" value={form.address} onChangeText={(v) => set("address", v)} />
          <Field label="Horário de atendimento" value={form.open_hours} onChangeText={(v) => set("open_hours", v)} />
          <Field label="Duração padrão (min)" value={form.default_duration} onChangeText={(v) => set("default_duration", v)} inputProps={{ keyboardType: "number-pad" }} />
          <Field label="Preço padrão (R$)" value={form.default_price} onChangeText={(v) => set("default_price", v)} inputProps={{ keyboardType: "decimal-pad" }} />
          {!!message && <Text style={message.includes("salvas") ? s.success : s.error}>{message}</Text>}
          <Button label="Salvar configurações" onPress={save} disabled={busy} />
        </ScrollView>
      )}
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  form: { padding: 16, gap: 16, paddingBottom: 36 },
  error: { color: c.error, padding: 16 },
  success: { color: c.brandPrimary, padding: 8, fontWeight: "600" },
}));
