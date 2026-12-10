import { useQuery, useQueryClient } from "@tanstack/react-query";
import dayjs from "dayjs";
import { useState } from "react";
import { ActivityIndicator, FlatList, Modal, Pressable, ScrollView, Text, View } from "react-native";

import { api } from "@/src/api";
import { BodyText, Button, Card, Choice, Field, PageHeader, Screen, useUiStyles } from "@/src/components/ui";
import { makeStyles } from "@/src/theme";

type Reminder = { id: string; title: string; description?: string; due_date: string; type: string; status: string; pet_id?: string; pet_name?: string };
type Pet = { id: string; name: string };
const TYPES = [
  { label: "Vacina", value: "vacina" },
  { label: "Consulta", value: "consulta" },
  { label: "Medicamento", value: "medicamento" },
  { label: "Retorno", value: "retorno" },
  { label: "Outro", value: "outro" },
];

export default function Reminders() {
  const s = useStyles();
  const ui = useUiStyles();
  const client = useQueryClient();
  const [modal, setModal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(dayjs().add(1, "day").format("YYYY-MM-DD"));
  const [type, setType] = useState("outro");
  const [petId, setPetId] = useState("");
  const [description, setDescription] = useState("");
  const { data = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["reminders"],
    queryFn: () => api<Reminder[]>("/reminders"),
  });
  const { data: pets = [] } = useQuery({ queryKey: ["pets", "reminder-picker"], queryFn: () => api<Pet[]>("/pets") });
  const refresh = () => Promise.all([
    client.invalidateQueries({ queryKey: ["reminders"] }),
    client.invalidateQueries({ queryKey: ["dashboard"] }),
  ]);
  const create = async () => {
    setError("");
    if (!title.trim()) return setError("Informe o título do lembrete.");
    setBusy(true);
    try {
      await api("/reminders", {
        method: "POST",
        body: { title: title.trim(), due_date: `${date}T12:00:00`, type, pet_id: petId || undefined, description: description || undefined },
      });
      setModal(false);
      setTitle("");
      setDescription("");
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível salvar o lembrete.");
    } finally {
      setBusy(false);
    }
  };
  const complete = async (item: Reminder) => {
    try {
      await api(`/reminders/${item.id}/complete`, { method: "POST" });
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível concluir o lembrete.");
    }
  };
  const remove = async (item: Reminder) => {
    try {
      await api(`/reminders/${item.id}`, { method: "DELETE" });
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível excluir o lembrete.");
    }
  };

  return (
    <Screen>
      <PageHeader title="Lembretes" action={<Pressable onPress={() => { setError(""); setModal(true); }}><Text style={s.add}>+ Novo</Text></Pressable>} />
      {!!error && <Text style={s.error}>{error}</Text>}
      {isLoading ? <ActivityIndicator style={{ marginTop: 40 }} /> : isError ? (
        <Pressable onPress={() => refetch()}><Text style={s.error}>Falha ao carregar lembretes. Toque para tentar novamente.</Text></Pressable>
      ) : (
        <FlatList
          data={data}
          keyExtractor={(item) => item.id}
          contentContainerStyle={s.list}
          ListEmptyComponent={<Text style={s.empty}>Nenhum lembrete cadastrado.</Text>}
          renderItem={({ item }) => (
            <Card>
              <Text style={s.title}>{item.title}</Text>
              <BodyText muted>{[item.pet_name, dayjs(item.due_date).format("DD/MM/YYYY"), item.type].filter(Boolean).join(" · ")}</BodyText>
              {!!item.description && <BodyText>{item.description}</BodyText>}
              <View style={s.actions}>
                {item.status !== "concluido" && <Pressable onPress={() => complete(item)}><Text style={s.action}>Concluir</Text></Pressable>}
                <Pressable onPress={() => remove(item)}><Text style={s.remove}>Excluir</Text></Pressable>
              </View>
            </Card>
          )}
        />
      )}
      <Modal visible={modal} animationType="slide" onRequestClose={() => setModal(false)}>
        <View style={ui.screen}>
          <PageHeader title="Novo lembrete" onBack={() => setModal(false)} />
          <ScrollView contentContainerStyle={s.form}>
            <Field label="Título" value={title} onChangeText={setTitle} inputProps={{ placeholder: "Ex.: Reforço da vacina" }} />
            <Field label="Data (AAAA-MM-DD)" value={date} onChangeText={setDate} />
            <Choice label="Tipo" value={type} options={TYPES} onChange={setType} />
            <Choice label="Pet (opcional)" value={petId} options={[{ label: "Sem pet", value: "" }, ...pets.map((p) => ({ label: p.name, value: p.id }))]} onChange={setPetId} />
            <Field label="Descrição" value={description} onChangeText={setDescription} inputProps={{ multiline: true }} />
            {!!error && <Text style={s.error}>{error}</Text>}
            <Button label="Salvar lembrete" onPress={create} disabled={busy} />
          </ScrollView>
        </View>
      </Modal>
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  add: { color: c.brandPrimary, fontWeight: "700", fontSize: 14, padding: 8 },
  list: { padding: 16, gap: 12, paddingBottom: 32 },
  title: { color: c.onSurface, fontSize: 16, fontWeight: "700" },
  actions: { flexDirection: "row", gap: 18, marginTop: 4 },
  action: { color: c.brandPrimary, fontWeight: "600" },
  remove: { color: c.error, fontWeight: "600" },
  empty: { color: c.onSurfaceTertiary, textAlign: "center", padding: 24 },
  error: { color: c.error, paddingHorizontal: 16, paddingVertical: 8 },
  form: { padding: 16, gap: 16, paddingBottom: 40 },
}));
