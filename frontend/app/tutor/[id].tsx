import { useLocalSearchParams, useRouter } from "expo-router";
import dayjs from "dayjs";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";

import { api } from "@/src/api";
import { BodyText, Button, Card, Field, PageHeader, Screen } from "@/src/components/ui";
import { makeStyles } from "@/src/theme";
import { formatBrazilianPhone } from "@/src/utils/phone";

type Pet = { id: string; name: string; species: string; breed?: string };
type TutorData = { tutor: { id: string; name: string; phone: string; whatsapp_opt_in?: boolean; email?: string; notes?: string }; pets: Pet[] };
type ConsentHistory = { opted_in: boolean; history: { id: string; opted_in: boolean; changed_at: string; source: string }[] };

export default function TutorPage() {
  const { id: rawId } = useLocalSearchParams<{ id: string }>();
  const id = String(rawId ?? "new");
  const isNew = id === "new";
  const router = useRouter();
  const client = useQueryClient();
  const s = useStyles();
  const [editing, setEditing] = useState(isNew);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [formValues, setFormValues] = useState({ name: "", phone: "", email: "", notes: "", whatsapp_opt_in: false });
  const [formDirty, setFormDirty] = useState(false);
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["tutor", id],
    queryFn: () => api<TutorData>(`/tutors/${id}`),
    enabled: !isNew,
  });
  const { data: consent } = useQuery({
    queryKey: ["tutor-whatsapp-consent", id],
    queryFn: () => api<ConsentHistory>(`/tutors/${id}/whatsapp-consent`),
    enabled: !isNew,
  });
  const form = !formDirty && data?.tutor ? {
      name: data.tutor.name ?? "",
      phone: formatBrazilianPhone(data.tutor.phone ?? ""),
      email: data.tutor.email ?? "",
      notes: data.tutor.notes ?? "",
      whatsapp_opt_in: data.tutor.whatsapp_opt_in ?? false,
    } : formValues;
  const set = (key: keyof typeof formValues, value: string | boolean) => {
    setFormDirty(true);
    setFormValues((current) => ({ ...(formDirty ? current : form), [key]: value }));
  };
  const save = async () => {
    setError("");
    if (!form.name.trim()) return setError("Informe o nome do tutor.");
    setBusy(true);
    try {
      const body = { name: form.name.trim(), phone: form.phone, whatsapp_opt_in: form.whatsapp_opt_in, email: form.email || undefined, notes: form.notes || undefined };
      const saved = isNew
        ? await api<{ id: string }>("/tutors", { method: "POST", body })
        : await api<{ id: string }>(`/tutors/${id}`, { method: "PUT", body });
      await Promise.all([
        client.invalidateQueries({ queryKey: ["tutors"] }),
        client.invalidateQueries({ queryKey: ["tutor", saved.id] }),
        client.invalidateQueries({ queryKey: ["tutor-whatsapp-consent", saved.id] }),
      ]);
      if (isNew) {
        setEditing(false);
        router.replace({ pathname: "/tutor/[id]", params: { id: saved.id } });
      }
      else setEditing(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível salvar o cadastro.");
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    setBusy(true);
    setError("");
    try {
      await api(`/tutors/${id}`, { method: "DELETE" });
      await client.invalidateQueries({ queryKey: ["tutors"] });
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível remover o tutor.");
    } finally {
      setBusy(false);
    }
  };

  if (!isNew && isLoading) return <Screen><ActivityIndicator style={{ marginTop: 48 }} /></Screen>;
  if (!isNew && isError) return <Screen><PageHeader title="Tutor" /><Text onPress={() => refetch()} style={s.error}>Falha ao carregar o cadastro. Toque para tentar novamente.</Text></Screen>;

  return (
    <Screen>
      <PageHeader title={isNew ? "Novo tutor" : data?.tutor.name ?? "Tutor"} action={!isNew && !editing ? <Pressable onPress={() => setEditing(true)}><Text style={s.link}>Editar</Text></Pressable> : undefined} />
      {editing ? (
        <ScrollView contentContainerStyle={s.form}>
          <Field label="Nome" value={form.name} onChangeText={(v) => set("name", v)} />
          <Field label="Telefone" value={form.phone} onChangeText={(v) => set("phone", formatBrazilianPhone(v))} inputProps={{ keyboardType: "phone-pad", maxLength: 15, placeholder: "(11) 99999-9999" }} />
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: form.whatsapp_opt_in }} style={s.consent} onPress={() => set("whatsapp_opt_in", !form.whatsapp_opt_in)}>
            <Text style={s.consentMark}>{form.whatsapp_opt_in ? "☑" : "□"}</Text>
            <Text style={s.consentText}>Autorizo o envio de lembretes de consulta por WhatsApp para este tutor.</Text>
          </Pressable>
          <Field label="E-mail" value={form.email} onChangeText={(v) => set("email", v)} inputProps={{ keyboardType: "email-address", autoCapitalize: "none" }} />
          <Field label="Observações" value={form.notes} onChangeText={(v) => set("notes", v)} inputProps={{ multiline: true }} />
          {!!error && <Text style={s.error}>{error}</Text>}
          <Button label={isNew ? "Cadastrar tutor" : "Salvar alterações"} onPress={save} disabled={busy} />
          {!isNew && <Button label="Voltar ao cadastro" onPress={() => setEditing(false)} secondary />}
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={s.body}>
          <Card>
            <Text style={s.sectionTitle}>Contato</Text>
            <BodyText>{data?.tutor.phone ? formatBrazilianPhone(data.tutor.phone) : "Telefone não informado"}</BodyText>
            {!!data?.tutor.email && <BodyText>{data.tutor.email}</BodyText>}
            {!!data?.tutor.notes && <BodyText muted>{data.tutor.notes}</BodyText>}
          </Card>
          <Card>
            <Text style={s.sectionTitle}>Consentimento de WhatsApp</Text>
            <BodyText>{consent?.opted_in ? "Autorizado para lembretes" : "Sem autorização para lembretes"}</BodyText>
            {consent?.history.map((event) => (
              <BodyText key={event.id} muted>
                {event.opted_in ? "Autorizado" : "Revogado"} · {dayjs(event.changed_at).format("DD/MM/YYYY HH:mm")}
              </BodyText>
            ))}
            {!consent?.history.length && <BodyText muted>O histórico começa quando o consentimento é registrado ou alterado.</BodyText>}
          </Card>
          <View style={s.sectionHeader}>
            <Text style={s.sectionTitle}>Pets ({data?.pets.length ?? 0})</Text>
            <Pressable onPress={() => router.push({ pathname: "/pet/[id]", params: { id: "new", tutorId: id } })}><Text style={s.link}>+ Novo pet</Text></Pressable>
          </View>
          {!data?.pets.length && <BodyText muted>Nenhum pet vinculado.</BodyText>}
          {data?.pets.map((pet) => (
            <Card key={pet.id} onPress={() => router.push({ pathname: "/pet/[id]", params: { id: pet.id } })}>
              <Text style={s.petName}>{pet.name}</Text>
              <BodyText muted>{pet.species}{pet.breed ? ` · ${pet.breed}` : ""}</BodyText>
            </Card>
          ))}
          {!!error && <Text style={s.error}>{error}</Text>}
          <Button label="Excluir tutor" onPress={remove} disabled={busy} secondary />
        </ScrollView>
      )}
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  form: { padding: 16, gap: 16, paddingBottom: 36 },
  body: { padding: 16, gap: 12, paddingBottom: 36 },
  sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  sectionTitle: { color: c.onSurface, fontSize: 17, fontWeight: "700" },
  petName: { color: c.onSurface, fontSize: 15, fontWeight: "600" },
  link: { color: c.brandPrimary, fontWeight: "700", padding: 8 },
  consent: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 6 },
  consentMark: { color: c.brandPrimary, fontSize: 22 },
  consentText: { flex: 1, color: c.onSurface, fontSize: 13, lineHeight: 18 },
  error: { color: c.error, padding: 12 },
}));
