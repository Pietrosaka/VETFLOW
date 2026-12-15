import { useQuery, useQueryClient } from "@tanstack/react-query";
import dayjs from "dayjs";
import { useState } from "react";
import DateTimePicker, { type DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { ActivityIndicator, FlatList, Modal, Platform, Pressable, RefreshControl, ScrollView, Text, TextInput, View, useWindowDimensions } from "react-native";
import { useRouter } from "expo-router";

import { api } from "@/src/api";
import { BodyText, Button, Card, Choice, Field, Screen, useUiStyles } from "@/src/components/ui";
import { makeStyles } from "@/src/theme";

const FILTERS = [
  { label: "Todos", value: "todos" },
  { label: "Agendados", value: "agendado" },
  { label: "Confirmados", value: "confirmado" },
  { label: "Concluídos", value: "concluido" },
  { label: "Cancelados", value: "cancelado" },
] as const;
const PERIODS = [
  { label: "Dia", value: "day" },
  { label: "Semana", value: "week" },
  { label: "Mês", value: "month" },
] as const;
const TYPES = [
  { label: "Consulta", value: "consulta" },
  { label: "Retorno", value: "retorno" },
  { label: "Vacina", value: "vacina" },
  { label: "Exame", value: "exame" },
  { label: "Visita", value: "visita" },
] as const;

type Appointment = {
  id: string;
  pet_id: string;
  pet_name: string;
  tutor_name: string;
  starts_at: string;
  duration_min?: number;
  type: string;
  status: string;
  location_type: string;
  price?: number;
  notes?: string;
};
type Pet = { id: string; name: string };

export default function Appointments() {
  const s = useStyles();
  const ui = useUiStyles();
  const { width } = useWindowDimensions();
  const compactLayout = width < 900;
  const router = useRouter();
  const client = useQueryClient();
  const [filter, setFilter] = useState("todos");
  const [filterDate, setFilterDate] = useState("");
  const [period, setPeriod] = useState("day");
  const [search, setSearch] = useState("");
  const [showFilterDatePicker, setShowFilterDatePicker] = useState(false);
  const [modal, setModal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [petId, setPetId] = useState("");
  const [date, setDate] = useState(dayjs().format("YYYY-MM-DD"));
  const [time, setTime] = useState(dayjs().add(1, "hour").format("HH:00"));
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [type, setType] = useState("consulta");
  const [duration, setDuration] = useState("");
  const [price, setPrice] = useState("");
  const [notes, setNotes] = useState("");
  const { data: appointments, isLoading, isError, isRefetching, refetch } = useQuery({
    queryKey: ["appointments", filterDate, period, filter, search],
    queryFn: () => {
      const selected = dayjs(`${filterDate || dayjs().format("YYYY-MM-DD")}T00:00:00`);
      let start = selected;
      let end = selected.add(1, "day");
      if (period === "week") {
        start = selected.subtract((selected.day() + 6) % 7, "day");
        end = start.add(1, "week");
      } else if (period === "month") {
        start = selected.startOf("month");
        end = start.add(1, "month");
      }
      const params = new URLSearchParams({
        from_date: start.toDate().toISOString(),
        to_date: end.subtract(1, "millisecond").toDate().toISOString(),
      });
      if (filter !== "todos") params.set("status", filter);
      if (search.trim()) params.set("search", search.trim());
      return api<Appointment[]>(`/appointments?${params.toString()}`);
    },
    refetchInterval: 30_000,
  });
  const { data: pets = [] } = useQuery({ queryKey: ["pets", "appointment-picker"], queryFn: () => api<Pet[]>("/pets") });
  const visibleAppointments = appointments;

  const formatTime = (value: string) => {
    const digits = value.replace(/\D/g, "").slice(0, 4);
    if (digits.length <= 2) return digits;
    return `${digits.slice(0, 2)}:${digits.slice(2)}`;
  };

  const formatBrl = (value: string) => {
    const digits = value.replace(/\D/g, "");
    if (!digits) return "";
    const cents = Number(digits);
    return `R$ ${(cents / 100).toLocaleString("pt-BR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  const parseBrl = (value: string) => {
    const digits = value.replace(/\D/g, "");
    return digits ? Number(digits) / 100 : 0;
  };

  const changeDate = (_event: DateTimePickerEvent, selectedDate?: Date) => {
    setShowDatePicker(Platform.OS === "ios");
    if (selectedDate) setDate(dayjs(selectedDate).format("YYYY-MM-DD"));
  };
  const changeFilterDate = (_event: DateTimePickerEvent, selectedDate?: Date) => {
    setShowFilterDatePicker(Platform.OS === "ios");
    if (selectedDate) setFilterDate(dayjs(selectedDate).format("YYYY-MM-DD"));
  };

  const invalidate = async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: ["appointments"] }),
      client.invalidateQueries({ queryKey: ["dashboard"] }),
    ]);
  };
  const create = async () => {
    setError("");
    if (!petId) return setError("Cadastre ou selecione um pet para agendar.");
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
      return setError("Informe um horário válido no formato HH:mm.");
    }
    const startsAt = new Date(`${date}T${time}:00`);
    if (Number.isNaN(startsAt.getTime())) return setError("Informe uma data e horário válidos.");
    const estimatedDuration = duration.trim() ? Number(duration) : undefined;
    if (estimatedDuration !== undefined && (!Number.isInteger(estimatedDuration) || estimatedDuration < 1)) {
      return setError("A duração estimada deve ser um número de minutos maior que zero.");
    }
    setBusy(true);
    try {
      await api("/appointments", {
        method: "POST",
        body: {
          pet_id: petId,
          starts_at: startsAt.toISOString(),
          duration_min: estimatedDuration,
          type,
          status: "agendado",
          location_type: "clinica",
          price: price ? parseBrl(price) : undefined,
          notes: notes || undefined,
        },
      });
      setModal(false);
      setNotes("");
      setPrice("");
      await invalidate();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível agendar.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen>
      <View style={s.desktopContent}>
      <View style={s.header}>
        <Text style={s.title}>Agenda</Text>
        <Pressable testID="appointment-create-button" style={s.add} onPress={() => { setError(""); setModal(true); }}>
          <Text style={s.addText}>+ Agendar</Text>
        </Pressable>
      </View>
      {compactLayout ? (
        <View style={s.mobileFilters}>
          {FILTERS.map((item) => (
            <Pressable
              key={item.value}
              accessibilityRole="button"
              accessibilityState={{ selected: filter === item.value }}
              testID={`appointment-filter-${item.value}`}
              onPress={() => setFilter(item.value)}
              style={[s.filter, s.mobileFilter, filter === item.value && s.filterOn]}
            >
              <Text style={[s.filterText, filter === item.value && s.filterTextOn]}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filters}>
          {FILTERS.map((item) => (
            <Pressable
              key={item.value}
              accessibilityRole="button"
              accessibilityState={{ selected: filter === item.value }}
              testID={`appointment-filter-${item.value}`}
              onPress={() => setFilter(item.value)}
              style={[s.filter, filter === item.value && s.filterOn]}
            >
              <Text style={[s.filterText, filter === item.value && s.filterTextOn]}>{item.label}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
      {compactLayout ? (
        <View style={s.mobilePeriods}>
          {PERIODS.map((item) => (
            <Pressable key={item.value} accessibilityRole="button" accessibilityState={{ selected: period === item.value }} onPress={() => setPeriod(item.value)} style={[s.period, s.mobilePeriod, period === item.value && s.periodOn]}>
              <Text style={[s.filterText, period === item.value && s.periodTextOn]}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filters}>
          {PERIODS.map((item) => (
            <Pressable key={item.value} accessibilityRole="button" accessibilityState={{ selected: period === item.value }} onPress={() => setPeriod(item.value)} style={[s.period, period === item.value && s.periodOn]}>
              <Text style={[s.filterText, period === item.value && s.periodTextOn]}>{item.label}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
      <View style={[s.dateFilter, compactLayout && s.mobileDateFilter]}>
        {compactLayout && <Text style={s.dateLabel}>Data de referência</Text>}
        {Platform.OS === "web" ? (
          <input
            aria-label="Data de referência da agenda"
            type="date"
            value={filterDate}
            onChange={(event) => setFilterDate(event.target.value)}
            style={{ minHeight: 40, flex: 1, borderRadius: 10, border: "1px solid #E2DDD2", background: "#F4F1EA", padding: "0 12px", color: "#212529", fontSize: 14, boxSizing: "border-box" }}
          />
        ) : (
          <>
            <Pressable accessibilityRole="button" style={s.dateButton} onPress={() => setShowFilterDatePicker(true)}>
              <Text style={s.dateText}>{filterDate ? dayjs(filterDate).format("DD/MM/YYYY") : "Data de referência"}</Text>
            </Pressable>
            {showFilterDatePicker && <DateTimePicker value={dayjs(filterDate || undefined).toDate()} mode="date" display={Platform.OS === "ios" ? "spinner" : "default"} onChange={changeFilterDate} />}
          </>
        )}
        {!!filterDate && <Pressable accessibilityRole="button" style={s.clearDate} onPress={() => setFilterDate("")}><Text style={s.clearDateText}>Limpar</Text></Pressable>}
      </View>
      <TextInput
        accessibilityLabel="Buscar consulta por pet ou tutor"
        placeholder="Buscar por pet ou tutor"
        value={search}
        onChangeText={setSearch}
        style={s.search}
      />
      {isLoading ? <ActivityIndicator style={{ marginTop: 40 }} /> : isError ? (
        <Pressable onPress={() => refetch()}><Text style={s.error}>Falha ao carregar agenda. Toque para tentar novamente.</Text></Pressable>
      ) : (
        <FlatList
          style={s.appointmentList}
          data={visibleAppointments}
          keyExtractor={(item) => item.id}
          contentContainerStyle={s.list}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); }} />}
          ListEmptyComponent={<Text style={s.empty}>Nenhum atendimento nesta lista.</Text>}
          renderItem={({ item }) => (
            <Card onPress={() => router.push(`/appointment/${item.id}`)}>
              <View style={s.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={s.pet}>{item.pet_name}</Text>
                  <BodyText muted>{item.tutor_name} · {dayjs(item.starts_at).format("DD/MM/YYYY [às] HH:mm")}</BodyText>
                </View>
                <Text style={[s.status, statusStyle(item.status, s)]}>{statusLabel(item.status)}</Text>
              </View>
              <BodyText>{item.type}{item.duration_min ? ` · ${item.duration_min} min` : ""}{item.price ? ` · R$ ${item.price.toFixed(2)}` : ""}</BodyText>
            </Card>
          )}
        />
      )}
      <Modal visible={modal} animationType="slide" onRequestClose={() => setModal(false)}>
        <View style={ui.screen}>
          <View style={s.modalHeader}>
            <Text style={s.title}>Novo atendimento</Text>
            <Pressable onPress={() => setModal(false)}><Text style={s.cancel}>Fechar</Text></Pressable>
          </View>
          <ScrollView contentContainerStyle={s.form}>
            <Choice label="Paciente" value={petId} options={pets.map((pet) => ({ label: pet.name, value: pet.id }))} onChange={setPetId} />
            <View style={s.field}>
              <Text style={s.fieldLabel}>Data</Text>
              {Platform.OS === "web" ? (
                <input
                  aria-label="Data"
                  type="date"
                  value={date}
                  onChange={(event) => setDate(event.target.value)}
                  style={{
                    minHeight: 48,
                    width: "100%",
                    borderRadius: 12,
                    border: "0",
                    background: "#F1F4F7",
                    padding: "0 14px",
                    color: "#0F172A",
                    fontSize: 15,
                    boxSizing: "border-box",
                  }}
                />
              ) : (
                <>
                  <Pressable accessibilityRole="button" style={s.dateButton} onPress={() => setShowDatePicker(true)}>
                    <Text style={s.dateText}>{dayjs(date).format("DD/MM/YYYY")}</Text>
                  </Pressable>
                  {showDatePicker && (
                    <DateTimePicker
                      value={dayjs(date).toDate()}
                      mode="date"
                      display={Platform.OS === "ios" ? "spinner" : "default"}
                      onChange={changeDate}
                    />
                  )}
                </>
              )}
            </View>
            <Field label="Horário" value={time} onChangeText={(value) => setTime(formatTime(value))} inputProps={{ placeholder: "14:30", keyboardType: "number-pad", maxLength: 5 }} />
            <Choice label="Tipo" value={type} options={[...TYPES]} onChange={setType} />
            <Field label="Duração estimada (opcional)" value={duration} onChangeText={setDuration} inputProps={{ keyboardType: "number-pad", placeholder: "Informe se tiver uma estimativa" }} />
            <Field label="Valor" value={price} onChangeText={(value) => setPrice(formatBrl(value))} inputProps={{ keyboardType: "number-pad", placeholder: "R$ 0,00" }} />
            <Field label="Observações" value={notes} onChangeText={setNotes} inputProps={{ multiline: true }} />
            {!!error && <Text style={s.error}>{error}</Text>}
            <Button label="Salvar atendimento" onPress={create} disabled={busy} />
          </ScrollView>
        </View>
      </Modal>
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  desktopContent: { flex: 1, width: "100%", maxWidth: 1440, minWidth: 0, alignSelf: "center" },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, paddingVertical: 12, minWidth: 0 },
  title: { fontSize: 24, fontWeight: "700", color: c.onSurface },
  add: { backgroundColor: c.brandPrimary, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10 },
  addText: { color: c.onBrandPrimary, fontWeight: "600" },
  filters: { flexDirection: "row", gap: 6, paddingHorizontal: 16, paddingBottom: 8 },
  mobileFilters: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingHorizontal: 16, paddingBottom: 10, alignItems: "stretch" },
  mobileFilter: { flexGrow: 1, flexBasis: "28%", minWidth: 0, minHeight: 44, paddingHorizontal: 6, paddingVertical: 10 },
  filter: { minWidth: 76, minHeight: 40, paddingHorizontal: 10, paddingVertical: 9, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: c.surfaceSecondary, borderWidth: 1, borderColor: c.border },
  filterOn: { backgroundColor: c.brandPrimary, borderColor: c.brandPrimary },
  filterText: { color: c.onSurfaceTertiary, fontSize: 12, textAlign: "center" },
  filterTextOn: { color: c.onBrandPrimary, fontWeight: "700" },
  period: { minWidth: 70, minHeight: 36, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, alignItems: "center", justifyContent: "center", backgroundColor: c.surfaceSecondary, borderWidth: 1, borderColor: c.border },
  mobilePeriods: { flexDirection: "row", gap: 8, paddingHorizontal: 16, paddingBottom: 10 },
  mobilePeriod: { flex: 1, minWidth: 0, minHeight: 42, paddingHorizontal: 8, paddingVertical: 9 },
  periodOn: { backgroundColor: c.brandTertiary, borderColor: c.brandPrimary },
  periodTextOn: { color: c.brandPrimary, fontWeight: "700" },
  dateFilter: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8, paddingHorizontal: 16, paddingBottom: 8 },
  mobileDateFilter: { flexDirection: "column", alignItems: "stretch", gap: 6, paddingBottom: 10 },
  dateLabel: { color: c.onSurfaceTertiary, fontSize: 12, fontWeight: "600" },
  search: { marginHorizontal: 16, marginBottom: 8, minHeight: 44, borderRadius: 12, backgroundColor: c.surfaceTertiary, paddingHorizontal: 14, color: c.onSurface, fontSize: 14 },
  clearDate: { paddingHorizontal: 8, paddingVertical: 10 },
  clearDateText: { color: c.brandPrimary, fontWeight: "600" },
  appointmentList: { flex: 1, minHeight: 0, width: "100%" },
  list: { padding: 16, gap: 12, paddingBottom: 36, width: "100%", maxWidth: 1440, alignSelf: "center" },
  cardTop: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  pet: { color: c.onSurface, fontWeight: "700", fontSize: 16 },
  status: { overflow: "hidden", borderRadius: 999, paddingHorizontal: 9, paddingVertical: 5, fontSize: 11, fontWeight: "700" },
  statusScheduled: { color: c.onWarning, backgroundColor: c.warning },
  statusConfirmed: { color: c.onInfo, backgroundColor: c.info },
  statusCompleted: { color: c.onSuccess, backgroundColor: c.success },
  statusCancelled: { color: c.onError, backgroundColor: c.error },
  cancel: { color: c.error, fontWeight: "600", fontSize: 14 },
  empty: { color: c.onSurfaceTertiary, textAlign: "center", padding: 24 },
  error: { color: c.error, padding: 16 },
  modalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, borderBottomWidth: 1, borderBottomColor: c.border },
  form: { padding: 16, gap: 16, paddingBottom: 36 },
  field: { gap: 6 },
  fieldLabel: { fontSize: 13, fontWeight: "600", color: c.onSurface },
  dateButton: { minHeight: 48, borderRadius: 12, backgroundColor: c.surfaceTertiary, justifyContent: "center", paddingHorizontal: 14 },
  dateText: { color: c.onSurface, fontSize: 15 },
}));

function statusLabel(status: string) {
  return ({ agendado: "Agendado", confirmado: "Confirmado", concluido: "Concluído", faltou: "Faltou", cancelado: "Cancelado" } as Record<string, string>)[status] ?? status;
}

function statusStyle(status: string, styles: ReturnType<typeof useStyles>) {
  if (status === "confirmado") return styles.statusConfirmed;
  if (status === "concluido") return styles.statusCompleted;
  if (status === "faltou" || status === "cancelado") return styles.statusCancelled;
  return styles.statusScheduled;
}
