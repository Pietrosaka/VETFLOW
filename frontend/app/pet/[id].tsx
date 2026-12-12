import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import dayjs from "dayjs";
import { useState, type ReactNode } from "react";
import DateTimePicker, { type DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { ActivityIndicator, Modal, Platform, Pressable, ScrollView, Text, View } from "react-native";

import { api } from "@/src/api";
import { BodyText, Button, Card, Choice, Field, PageHeader, Screen, useUiStyles } from "@/src/components/ui";
import { makeStyles } from "@/src/theme";

type Tutor = { id: string; name: string };
type Pet = { id: string; name: string; tutor_id: string; species: string; breed?: string; birth_date?: string; weight?: number; notes?: string };
type ClinicalData = { pet: Pet; tutor?: { name: string }; records: any[]; vaccinations: any[]; treatments: any[]; prescriptions: any[] };
type ClinicalKind = "record" | "vaccination" | "treatment" | "prescription";

const emptyClinicalForm = (date?: string) => ({
  date: date ? dayjs(date).format("YYYY-MM-DD") : dayjs().format("YYYY-MM-DD"),
  name: "",
  diagnosis: "",
  complaint: "",
  notes: "",
  nextDue: "",
  medication: "",
  dosage: "",
  frequency: "",
});

export default function PetPage() {
  const { id: rawId, tutorId, appointmentId, appointmentDate } = useLocalSearchParams<{ id: string; tutorId?: string; appointmentId?: string; appointmentDate?: string }>();
  const id = String(rawId ?? "new");
  const isNew = id === "new";
  const router = useRouter();
  const client = useQueryClient();
  const s = useStyles();
  const ui = useUiStyles();
  const [editing, setEditing] = useState(isNew);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [clinicalError, setClinicalError] = useState("");
  const [clinicalKind, setClinicalKind] = useState<ClinicalKind | null>(appointmentId ? "record" : null);
  const [clinicalForm, setClinicalForm] = useState(() => emptyClinicalForm(appointmentDate));
  const [formValues, setFormValues] = useState({ tutor_id: String(tutorId ?? ""), name: "", species: "cao", breed: "", birth_date: "", weight: "", notes: "" });
  const [formDirty, setFormDirty] = useState(false);
  const [showBirthDatePicker, setShowBirthDatePicker] = useState(false);
  const { data: tutors = [] } = useQuery({ queryKey: ["tutors", "pet-form"], queryFn: () => api<Tutor[]>("/tutors") });
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["pet-full", id],
    queryFn: () => api<ClinicalData>(`/pets/${id}/full`),
    enabled: !isNew,
  });

  const form = !formDirty && data?.pet ? {
      tutor_id: data.pet.tutor_id,
      name: data.pet.name ?? "",
      species: data.pet.species ?? "cao",
      breed: data.pet.breed ?? "",
      birth_date: data.pet.birth_date ?? "",
      weight: data.pet.weight == null ? "" : String(data.pet.weight),
      notes: data.pet.notes ?? "",
    } : formValues;

  const updateForm = (key: keyof typeof formValues, value: string) => {
    setFormDirty(true);
    setFormValues((current) => ({ ...(formDirty ? current : form), [key]: value }));
  };
  const changeBirthDate = (_event: DateTimePickerEvent, selectedDate?: Date) => {
    setShowBirthDatePicker(Platform.OS === "ios");
    if (selectedDate) updateForm("birth_date", dayjs(selectedDate).format("YYYY-MM-DD"));
  };
  const updateClinical = (key: keyof ReturnType<typeof emptyClinicalForm>, value: string) => setClinicalForm((current) => ({ ...current, [key]: value }));
  const refresh = async (petId = id) => {
    await Promise.all([
      client.invalidateQueries({ queryKey: ["pets"] }),
      client.invalidateQueries({ queryKey: ["pet-full", petId] }),
      client.invalidateQueries({ queryKey: ["dashboard"] }),
    ]);
  };
  const savePet = async () => {
    setError("");
    if (!form.name.trim()) return setError("Informe o nome do pet.");
    if (!form.tutor_id) return setError("Selecione um tutor.");
    setBusy(true);
    try {
      const body = {
        tutor_id: form.tutor_id,
        name: form.name.trim(),
        species: form.species,
        breed: form.breed || undefined,
        birth_date: form.birth_date || undefined,
        weight: form.weight ? Number(form.weight.replace(",", ".")) : undefined,
        notes: form.notes || undefined,
      };
      const saved = isNew
        ? await api<Pet>("/pets", { method: "POST", body })
        : await api<Pet>(`/pets/${id}`, { method: "PUT", body });
      await refresh(saved.id);
      if (isNew) {
        setEditing(false);
        router.replace({ pathname: "/pet/[id]", params: { id: saved.id } });
      }
      else setEditing(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível salvar o cadastro.");
    } finally {
      setBusy(false);
    }
  };
  const saveClinical = async () => {
    if (!clinicalKind) return;
    setClinicalError("");
    if (clinicalKind === "record" && !clinicalForm.complaint.trim()) {
      return setClinicalError("Informe a queixa principal.");
    }
    if ((clinicalKind === "vaccination" || clinicalKind === "treatment") && !clinicalForm.name.trim()) {
      return setClinicalError("Informe o nome.");
    }
    setBusy(true);
    try {
      if (clinicalKind === "record") {
        await api("/records", {
          method: "POST",
          body: {
            pet_id: id,
            appointment_id: appointmentId || undefined,
            date: clinicalForm.date,
            chief_complaint: clinicalForm.complaint,
            diagnosis: clinicalForm.diagnosis || undefined,
            anamnesis: clinicalForm.notes || undefined,
            progress: clinicalForm.frequency || undefined,
          },
        });
      } else if (clinicalKind === "vaccination") {
        await api("/vaccinations", {
          method: "POST",
          body: { pet_id: id, vaccine_name: clinicalForm.name, applied_date: clinicalForm.date, next_due_date: clinicalForm.nextDue || undefined, batch: clinicalForm.diagnosis || undefined, notes: clinicalForm.notes || undefined },
        });
      } else if (clinicalKind === "treatment") {
        await api("/treatments", {
          method: "POST",
          body: {
            pet_id: id,
            name: clinicalForm.name,
            diagnosis: clinicalForm.diagnosis || undefined,
            start_date: clinicalForm.date,
            notes: clinicalForm.notes || undefined,
            medications: clinicalForm.medication ? [{ name: clinicalForm.medication, dose: clinicalForm.dosage, frequency: clinicalForm.frequency }] : [],
          },
        });
      } else {
        if (!clinicalForm.medication.trim()) return setClinicalError("Informe ao menos um medicamento.");
        await api("/prescriptions", {
          method: "POST",
          body: {
            pet_id: id,
            date: clinicalForm.date,
            items: [{ medication: clinicalForm.medication, dosage: clinicalForm.dosage }],
            observations: clinicalForm.notes || undefined,
          },
        });
      }
      setClinicalKind(null);
      setClinicalForm(emptyClinicalForm());
      await refresh();
    } catch (e) {
      setClinicalError(e instanceof Error ? e.message : "Não foi possível salvar o registro.");
    } finally {
      setBusy(false);
    }
  };
  const deleteClinical = async (kind: ClinicalKind, itemId: string) => {
    const route = { record: "records", vaccination: "vaccinations", treatment: "treatments", prescription: "prescriptions" }[kind];
    try {
      await api(`/${route}/${itemId}`, { method: "DELETE" });
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível remover o item.");
    }
  };
  const removePet = async () => {
    setError("");
    setBusy(true);
    try {
      await api(`/pets/${id}`, { method: "DELETE" });
      await refresh();
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível excluir o pet.");
    } finally {
      setBusy(false);
    }
  };

  if (!isNew && isLoading) return <Screen><ActivityIndicator style={{ marginTop: 48 }} /></Screen>;
  if (!isNew && isError) return <Screen><PageHeader title="Pet" /><Text onPress={() => refetch()} style={s.error}>Falha ao carregar o prontuário. Toque para tentar novamente.</Text></Screen>;

  return (
    <Screen>
      <PageHeader title={isNew ? "Novo pet" : data?.pet.name ?? "Pet"} action={!isNew && !editing ? <Pressable onPress={() => setEditing(true)}><Text style={s.link}>Editar</Text></Pressable> : undefined} />
      {editing ? (
        <ScrollView contentContainerStyle={s.form}>
          <Field label="Nome do pet" value={form.name} onChangeText={(v) => updateForm("name", v)} inputProps={{ placeholder: "Nome" }} />
          <Choice label="Tutor responsável" value={form.tutor_id} options={tutors.map((tutor) => ({ value: tutor.id, label: tutor.name }))} onChange={(v) => updateForm("tutor_id", v)} />
          {!tutors.length && (
            <View style={s.noTutors}>
              <Text style={s.error}>Cadastre um tutor antes de adicionar um pet.</Text>
              <Button label="Cadastrar tutor" onPress={() => router.push({ pathname: "/tutor/[id]", params: { id: "new" } })} secondary />
            </View>
          )}
          <Choice label="Espécie" value={form.species} options={[
            { label: "Cão", value: "cao" }, { label: "Gato", value: "gato" }, { label: "Ave", value: "ave" }, { label: "Réptil", value: "reptil" }, { label: "Outro", value: "outro" },
          ]} onChange={(v) => updateForm("species", v)} />
          <Field label="Raça" value={form.breed} onChangeText={(v) => updateForm("breed", v)} />
          <View style={ui.field}>
            <Text style={ui.label}>Data de nascimento</Text>
            {Platform.OS === "web" ? (
              <input
                aria-label="Data de nascimento"
                type="date"
                max={dayjs().format("YYYY-MM-DD")}
                value={form.birth_date}
                onChange={(event) => updateForm("birth_date", event.target.value)}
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
                <Pressable accessibilityRole="button" style={s.dateButton} onPress={() => setShowBirthDatePicker(true)}>
                  <Text style={s.dateText}>{form.birth_date ? dayjs(form.birth_date).format("DD/MM/YYYY") : "Selecionar data"}</Text>
                </Pressable>
                {showBirthDatePicker && (
                  <DateTimePicker
                    value={form.birth_date ? dayjs(form.birth_date).toDate() : new Date()}
                    mode="date"
                    display={Platform.OS === "ios" ? "spinner" : "default"}
                    maximumDate={new Date()}
                    onChange={changeBirthDate}
                  />
                )}
              </>
            )}
          </View>
          <Field label="Peso (kg)" value={form.weight} onChangeText={(v) => updateForm("weight", v)} inputProps={{ keyboardType: "decimal-pad" }} />
          <Field label="Observações" value={form.notes} onChangeText={(v) => updateForm("notes", v)} inputProps={{ multiline: true }} />
          {!!error && <Text style={s.error}>{error}</Text>}
          <Button label={isNew ? "Cadastrar pet" : "Salvar alterações"} onPress={savePet} disabled={busy || !tutors.length} />
          {!isNew && <Button label="Voltar ao prontuário" onPress={() => setEditing(false)} secondary />}
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={s.body}>
          <Card>
            <Text style={s.sectionTitle}>Dados do paciente</Text>
            <BodyText>Espécie: {data?.pet.species}{data?.pet.breed ? ` · ${data.pet.breed}` : ""}</BodyText>
            <BodyText>Tutor: {data?.tutor?.name ?? "Não informado"}</BodyText>
            {!!data?.pet.birth_date && <BodyText>Nascimento: {dayjs(data.pet.birth_date).format("DD/MM/YYYY")}</BodyText>}
            {data?.pet.weight != null && <BodyText>Peso: {data.pet.weight} kg</BodyText>}
            {!!data?.pet.notes && <BodyText muted>{data.pet.notes}</BodyText>}
          </Card>
          {!!error && <Text style={s.error}>{error}</Text>}
          <Section title="Prontuário" onAdd={() => { setClinicalError(""); setClinicalKind("record"); }}>
            {!data?.records.length && <BodyText muted>Nenhum registro clínico.</BodyText>}
            {data?.records.map((item) => (
              <ClinicalCard key={item.id} title={item.chief_complaint} detail={[item.date && dayjs(item.date).format("DD/MM/YYYY"), item.diagnosis].filter(Boolean).join(" · ")} onDelete={() => deleteClinical("record", item.id)} />
            ))}
          </Section>
          <Section title="Vacinas" onAdd={() => { setClinicalError(""); setClinicalKind("vaccination"); }}>
            {!data?.vaccinations.length && <BodyText muted>Nenhuma vacina registrada.</BodyText>}
            {data?.vaccinations.map((item) => (
              <ClinicalCard key={item.id} title={item.vaccine_name} detail={`Aplicada em ${dayjs(item.applied_date).format("DD/MM/YYYY")}${item.next_due_date ? ` · Próxima: ${dayjs(item.next_due_date).format("DD/MM/YYYY")}` : ""}`} onDelete={() => deleteClinical("vaccination", item.id)} />
            ))}
          </Section>
          <Section title="Tratamentos" onAdd={() => { setClinicalError(""); setClinicalKind("treatment"); }}>
            {!data?.treatments.length && <BodyText muted>Nenhum tratamento registrado.</BodyText>}
            {data?.treatments.map((item) => (
              <ClinicalCard key={item.id} title={item.name} detail={`${item.status} · início ${dayjs(item.start_date).format("DD/MM/YYYY")}`} onDelete={() => deleteClinical("treatment", item.id)} />
            ))}
          </Section>
          <Section title="Receitas" onAdd={() => { setClinicalError(""); setClinicalKind("prescription"); }}>
            {!data?.prescriptions.length && <BodyText muted>Nenhuma receita registrada.</BodyText>}
            {data?.prescriptions.map((item) => (
              <ClinicalCard key={item.id} title={(item.items ?? []).map((med: any) => med.medication).join(", ") || "Receita"} detail={dayjs(item.date).format("DD/MM/YYYY")} onDelete={() => deleteClinical("prescription", item.id)} />
            ))}
          </Section>
          <Button label="Excluir pet" onPress={removePet} disabled={busy} secondary />
        </ScrollView>
      )}
      <Modal visible={clinicalKind !== null} animationType="slide" onRequestClose={() => setClinicalKind(null)}>
        <View style={ui.screen}>
          <PageHeader title={clinicalTitle(clinicalKind)} onBack={() => setClinicalKind(null)} />
          <ScrollView contentContainerStyle={s.form}>
            <Field label="Data (AAAA-MM-DD)" value={clinicalForm.date} onChangeText={(v) => updateClinical("date", v)} />
            {clinicalKind === "record" && <>
              <Field label="Queixa principal" value={clinicalForm.complaint} onChangeText={(v) => updateClinical("complaint", v)} />
              <Field label="Diagnóstico" value={clinicalForm.diagnosis} onChangeText={(v) => updateClinical("diagnosis", v)} />
              <Field label="Anamnese" value={clinicalForm.notes} onChangeText={(v) => updateClinical("notes", v)} inputProps={{ multiline: true }} />
              <Field label="Evolução" value={clinicalForm.frequency} onChangeText={(v) => updateClinical("frequency", v)} inputProps={{ multiline: true }} />
            </>}
            {clinicalKind === "vaccination" && <>
              <Field label="Vacina" value={clinicalForm.name} onChangeText={(v) => updateClinical("name", v)} />
              <Field label="Próxima dose (opcional)" value={clinicalForm.nextDue} onChangeText={(v) => updateClinical("nextDue", v)} inputProps={{ placeholder: "AAAA-MM-DD" }} />
              <Field label="Lote" value={clinicalForm.diagnosis} onChangeText={(v) => updateClinical("diagnosis", v)} />
              <Field label="Observações" value={clinicalForm.notes} onChangeText={(v) => updateClinical("notes", v)} />
            </>}
            {clinicalKind === "treatment" && <>
              <Field label="Nome do tratamento" value={clinicalForm.name} onChangeText={(v) => updateClinical("name", v)} />
              <Field label="Diagnóstico" value={clinicalForm.diagnosis} onChangeText={(v) => updateClinical("diagnosis", v)} />
              <Field label="Medicamento (opcional)" value={clinicalForm.medication} onChangeText={(v) => updateClinical("medication", v)} />
              <Field label="Dose" value={clinicalForm.dosage} onChangeText={(v) => updateClinical("dosage", v)} />
              <Field label="Frequência" value={clinicalForm.frequency} onChangeText={(v) => updateClinical("frequency", v)} />
              <Field label="Observações" value={clinicalForm.notes} onChangeText={(v) => updateClinical("notes", v)} inputProps={{ multiline: true }} />
            </>}
            {clinicalKind === "prescription" && <>
              <Field label="Medicamento" value={clinicalForm.medication} onChangeText={(v) => updateClinical("medication", v)} />
              <Field label="Posologia" value={clinicalForm.dosage} onChangeText={(v) => updateClinical("dosage", v)} />
              <Field label="Observações" value={clinicalForm.notes} onChangeText={(v) => updateClinical("notes", v)} inputProps={{ multiline: true }} />
            </>}
            {!!clinicalError && <Text style={s.error}>{clinicalError}</Text>}
            <Button label="Salvar registro" onPress={saveClinical} disabled={busy} />
          </ScrollView>
        </View>
      </Modal>
    </Screen>
  );
}

function clinicalTitle(kind: ClinicalKind | null) {
  return ({ record: "Novo prontuário", vaccination: "Nova vacina", treatment: "Novo tratamento", prescription: "Nova receita" } as const)[kind ?? "record"];
}

function Section({ title, onAdd, children }: { title: string; onAdd: () => void; children: ReactNode }) {
  const s = useStyles();
  return (
    <View style={s.section}>
      <View style={s.sectionHeader}>
        <Text style={s.sectionTitle}>{title}</Text>
        <Pressable onPress={onAdd}><Text style={s.link}>+ Adicionar</Text></Pressable>
      </View>
      {children}
    </View>
  );
}

function ClinicalCard({ title, detail, onDelete }: { title: string; detail: string; onDelete: () => void }) {
  const s = useStyles();
  return (
    <Card>
      <View style={s.clinicalRow}>
        <View style={{ flex: 1 }}>
          <Text style={s.clinicalTitle}>{title}</Text>
          <Text style={s.clinicalDetail}>{detail}</Text>
        </View>
        <Pressable onPress={onDelete}><Text style={s.remove}>Excluir</Text></Pressable>
      </View>
    </Card>
  );
}

const useStyles = makeStyles((c) => ({
  form: { padding: 16, gap: 16, paddingBottom: 40 },
  body: { padding: 16, gap: 16, paddingBottom: 40 },
  section: { gap: 10 },
  sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  sectionTitle: { color: c.onSurface, fontSize: 17, fontWeight: "700" },
  clinicalRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  clinicalTitle: { color: c.onSurface, fontSize: 14, fontWeight: "600" },
  clinicalDetail: { color: c.onSurfaceTertiary, fontSize: 12, marginTop: 3 },
  link: { color: c.brandPrimary, fontWeight: "700", padding: 8 },
  dateButton: { minHeight: 48, borderRadius: 12, backgroundColor: c.surfaceTertiary, paddingHorizontal: 14, justifyContent: "center" },
  dateText: { color: c.onSurface, fontSize: 15 },
  noTutors: { gap: 8, padding: 12, borderRadius: 12, backgroundColor: c.brandTertiary },
  remove: { color: c.error, fontSize: 12, fontWeight: "600" },
  error: { color: c.error, padding: 12 },
}));
