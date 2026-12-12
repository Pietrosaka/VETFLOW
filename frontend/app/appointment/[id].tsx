import { useQuery, useQueryClient } from "@tanstack/react-query";
import dayjs from "dayjs";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";

import { api } from "@/src/api";
import { BodyText, Button, Card, PageHeader, Screen } from "@/src/components/ui";
import { makeStyles } from "@/src/theme";

type Appointment = {
  id: string;
  pet_id: string;
  pet_name: string;
  pet_species?: string;
  tutor_name: string;
  tutor_phone?: string;
  starts_at: string;
  duration_min?: number;
  type: string;
  status: string;
  location_type: string;
  address?: string;
  price?: number;
  notes?: string;
};
type WhatsappReminder = {
  id: string;
  state: string;
  delivery_status?: string;
  attempted_at?: string;
  sent_at?: string;
  delivered_at?: string;
  read_at?: string;
  responded_at?: string;
  response?: string;
  delivery_error?: string;
};

const STATUS_LABELS: Record<string, string> = {
  agendado: "Agendada",
  confirmado: "Confirmada",
  concluido: "Concluída",
  cancelado: "Cancelada",
  faltou: "Faltou",
};

export default function AppointmentDetail() {
  const s = useStyles();
  const client = useQueryClient();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["appointment", id],
    queryFn: () => api<Appointment>(`/appointments/${id}`),
    enabled: Boolean(id),
    refetchInterval: 30_000,
  });
  const { data: reminders = [] } = useQuery({
    queryKey: ["appointment-whatsapp-reminders", id],
    queryFn: () => api<WhatsappReminder[]>(`/appointments/${id}/whatsapp-reminders`),
    enabled: Boolean(id),
    refetchInterval: 30_000,
  });

  const changeStatus = async (status: string) => {
    if (!data) return;
    setError("");
    setSaving(true);
    try {
      const updated = await api<Appointment>(`/appointments/${data.id}/status`, {
        method: "PATCH",
        body: { status },
      });
      client.setQueryData(["appointment", id], updated);
      await Promise.all([
        client.invalidateQueries({ queryKey: ["appointments"] }),
        client.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível atualizar o atendimento.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <PageHeader title="Detalhe do atendimento" />
      {isLoading ? <ActivityIndicator style={{ marginTop: 40 }} /> : isError || !data ? (
        <Pressable onPress={() => refetch()}><Text style={s.error}>Não foi possível carregar o atendimento. Toque para tentar novamente.</Text></Pressable>
      ) : (
        <ScrollView contentContainerStyle={s.content}>
          <Card>
            <View style={s.titleRow}>
              <View style={{ flex: 1 }}>
                <Text style={s.pet}>{data.pet_name}</Text>
                <BodyText muted>{data.pet_species || "Paciente"} · {data.tutor_name}</BodyText>
              </View>
              <Text style={[s.status, statusStyle(data.status, s)]}>{STATUS_LABELS[data.status] ?? data.status}</Text>
            </View>
            <BodyText>{dayjs(data.starts_at).format("DD/MM/YYYY [às] HH:mm")}</BodyText>
            <BodyText muted>{data.type}{data.duration_min ? ` · ${data.duration_min} min` : ""}</BodyText>
            <BodyText muted>{data.location_type === "domicilio" ? "Atendimento domiciliar" : "Na clínica"}{data.address ? ` · ${data.address}` : ""}</BodyText>
            {data.tutor_phone ? <BodyText muted>WhatsApp do tutor: {data.tutor_phone}</BodyText> : null}
            {data.price ? <BodyText>Valor: {data.price.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</BodyText> : null}
            {data.notes ? <BodyText>Observações: {data.notes}</BodyText> : null}
          </Card>
          <Card>
            <Text style={s.sectionTitle}>Lembretes por WhatsApp</Text>
            {!reminders.length ? <BodyText muted>Nenhum lembrete enviado para esta consulta.</BodyText> : reminders.map((reminder) => (
              <View key={reminder.id} style={s.reminder}>
                <Text style={s.reminderTitle}>{reminderStatus(reminder.delivery_status ?? reminder.state)}</Text>
                {!!reminder.attempted_at && <BodyText muted>Tentativa: {dayjs(reminder.attempted_at).format("DD/MM/YYYY HH:mm")}</BodyText>}
                {!!reminder.delivered_at && <BodyText muted>Entregue: {dayjs(reminder.delivered_at).format("DD/MM/YYYY HH:mm")}</BodyText>}
                {!!reminder.read_at && <BodyText muted>Lido: {dayjs(reminder.read_at).format("DD/MM/YYYY HH:mm")}</BodyText>}
                {!!reminder.response && <BodyText muted>Resposta do tutor: {reminder.response === "1" ? "Confirmou" : "Cancelou"}</BodyText>}
                {!!reminder.delivery_error && <BodyText muted>Detalhes: {reminder.delivery_error}</BodyText>}
              </View>
            ))}
          </Card>
          <Button
            label="Abrir prontuário do pet"
            secondary
            onPress={() => router.push({
              pathname: "/pet/[id]",
              params: { id: data.pet_id, appointmentId: data.id, appointmentDate: data.starts_at },
            })}
          />
          {Boolean(error) && <Text style={s.error}>{error}</Text>}
          {data.status === "agendado" && (
            <>
              <Button label="Confirmar atendimento" onPress={() => changeStatus("confirmado")} disabled={saving} />
              <Button label="Cancelar atendimento" secondary onPress={() => changeStatus("cancelado")} disabled={saving} />
            </>
          )}
          {data.status === "confirmado" && (
            <>
              <Button label="Concluir atendimento" onPress={() => changeStatus("concluido")} disabled={saving} />
              <Button label="Cancelar atendimento" secondary onPress={() => changeStatus("cancelado")} disabled={saving} />
            </>
          )}
          {["concluido", "cancelado", "faltou"].includes(data.status) && <Text style={s.terminal}>Este atendimento não possui novas ações disponíveis.</Text>}
        </ScrollView>
      )}
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  titleRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  pet: { color: c.onSurface, fontWeight: "700", fontSize: 20, marginBottom: 3 },
  status: { overflow: "hidden", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6, fontSize: 12, fontWeight: "700" },
  statusScheduled: { color: c.onWarning, backgroundColor: c.warning },
  statusConfirmed: { color: c.onInfo, backgroundColor: c.info },
  statusCompleted: { color: c.onSuccess, backgroundColor: c.success },
  statusCancelled: { color: c.onError, backgroundColor: c.error },
  error: { color: c.error, padding: 16 },
  terminal: { color: c.onSurfaceTertiary, textAlign: "center", padding: 12 },
  sectionTitle: { color: c.onSurface, fontSize: 16, fontWeight: "700" },
  reminder: { paddingTop: 8, borderTopWidth: 1, borderTopColor: c.border, gap: 2 },
  reminderTitle: { color: c.onSurface, fontWeight: "600", fontSize: 14 },
}));

function reminderStatus(status: string) {
  return ({ sending: "Envio em andamento", sent: "Enviado", delivered: "Entregue", read: "Lido", failed: "Falha no envio", responded: "Tutor respondeu", skipped: "Não enviado" } as Record<string, string>)[status] ?? status;
}

function statusStyle(status: string, styles: ReturnType<typeof useStyles>) {
  if (status === "confirmado") return styles.statusConfirmed;
  if (status === "concluido") return styles.statusCompleted;
  if (status === "cancelado" || status === "faltou") return styles.statusCancelled;
  return styles.statusScheduled;
}
