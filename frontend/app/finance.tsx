import { useQuery, useQueryClient } from "@tanstack/react-query";
import dayjs from "dayjs";
import { useState } from "react";
import { ActivityIndicator, FlatList, Modal, Pressable, ScrollView, Text, View } from "react-native";

import { api } from "@/src/api";
import { BodyText, Button, Card, Choice, Field, PageHeader, Screen, useUiStyles } from "@/src/components/ui";
import { makeStyles } from "@/src/theme";

type FinanceItem = { id: string; date: string; description: string; amount: number; type: string; status: string; payment_method?: string };
const brl = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export default function Finance() {
  const s = useStyles();
  const ui = useUiStyles();
  const client = useQueryClient();
  const [modal, setModal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [type, setType] = useState("receita");
  const [status, setStatus] = useState("pago");
  const [method, setMethod] = useState("pix");
  const { data = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["finances"],
    queryFn: () => api<FinanceItem[]>("/finances"),
  });
  const totals = data.reduce((acc, item) => {
    if (item.status === "pago") acc[item.type] = (acc[item.type] ?? 0) + item.amount;
    return acc;
  }, {} as Record<string, number>);
  const refresh = () => Promise.all([
    client.invalidateQueries({ queryKey: ["finances"] }),
    client.invalidateQueries({ queryKey: ["dashboard"] }),
  ]);
  const create = async () => {
    setError("");
    const parsedAmount = Number(amount.replace(",", "."));
    if (!description.trim() || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      return setError("Informe uma descrição e um valor maior que zero.");
    }
    setBusy(true);
    try {
      await api("/finances", {
        method: "POST",
        body: { date: new Date().toISOString(), description: description.trim(), amount: parsedAmount, type, status, payment_method: method },
      });
      setModal(false);
      setDescription("");
      setAmount("");
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível salvar o lançamento.");
    } finally {
      setBusy(false);
    }
  };
  const toggleStatus = async (item: FinanceItem) => {
    try {
      await api(`/finances/${item.id}`, {
        method: "PUT",
        body: { date: item.date, description: item.description, amount: item.amount, type: item.type, status: item.status === "pago" ? "pendente" : "pago", payment_method: item.payment_method },
      });
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível atualizar o lançamento.");
    }
  };
  const remove = async (id: string) => {
    try {
      await api(`/finances/${id}`, { method: "DELETE" });
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível excluir o lançamento.");
    }
  };

  return (
    <Screen>
      <PageHeader title="Financeiro" action={<Pressable onPress={() => { setError(""); setModal(true); }}><Text style={s.add}>+ Lançamento</Text></Pressable>} />
      <View style={s.summary}>
        <View style={s.summaryCard}><Text style={s.summaryLabel}>Receitas pagas</Text><Text style={s.income}>{brl(totals.receita ?? 0)}</Text></View>
        <View style={s.summaryCard}><Text style={s.summaryLabel}>Despesas pagas</Text><Text style={s.expense}>{brl(totals.despesa ?? 0)}</Text></View>
      </View>
      {!!error && <Text style={s.error}>{error}</Text>}
      {isLoading ? <ActivityIndicator style={{ marginTop: 40 }} /> : isError ? (
        <Pressable onPress={() => refetch()}><Text style={s.error}>Falha ao carregar financeiro. Toque para tentar novamente.</Text></Pressable>
      ) : (
        <FlatList
          data={data}
          keyExtractor={(item) => item.id}
          contentContainerStyle={s.list}
          ListEmptyComponent={<Text style={s.empty}>Nenhum lançamento cadastrado.</Text>}
          renderItem={({ item }) => (
            <Card>
              <View style={s.row}>
                <View style={{ flex: 1 }}>
                  <Text style={s.description}>{item.description}</Text>
                  <BodyText muted>{dayjs(item.date).format("DD/MM/YYYY")} · {item.type} · {item.status}</BodyText>
                </View>
                <Text style={[s.amount, item.type === "despesa" && s.expense]}>{brl(item.amount)}</Text>
              </View>
              <View style={s.actions}>
                <Pressable onPress={() => toggleStatus(item)}><Text style={s.action}>{item.status === "pago" ? "Marcar pendente" : "Marcar pago"}</Text></Pressable>
                <Pressable onPress={() => remove(item.id)}><Text style={s.remove}>Excluir</Text></Pressable>
              </View>
            </Card>
          )}
        />
      )}
      <Modal visible={modal} animationType="slide" onRequestClose={() => setModal(false)}>
        <View style={ui.screen}>
          <PageHeader title="Novo lançamento" onBack={() => setModal(false)} />
          <ScrollView contentContainerStyle={s.form}>
            <Field label="Descrição" value={description} onChangeText={setDescription} />
            <Field label="Valor (R$)" value={amount} onChangeText={setAmount} inputProps={{ keyboardType: "decimal-pad" }} />
            <Choice label="Tipo" value={type} options={[{ label: "Receita", value: "receita" }, { label: "Despesa", value: "despesa" }]} onChange={setType} />
            <Choice label="Situação" value={status} options={[{ label: "Pago", value: "pago" }, { label: "Pendente", value: "pendente" }]} onChange={setStatus} />
            <Choice label="Forma de pagamento" value={method} options={[
              { label: "Pix", value: "pix" }, { label: "Dinheiro", value: "dinheiro" }, { label: "Cartão", value: "cartao" }, { label: "Transferência", value: "transferencia" },
            ]} onChange={setMethod} />
            {!!error && <Text style={s.error}>{error}</Text>}
            <Button label="Salvar lançamento" onPress={create} disabled={busy} />
          </ScrollView>
        </View>
      </Modal>
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  add: { color: c.brandPrimary, fontWeight: "700", fontSize: 13, padding: 8 },
  summary: { flexDirection: "row", gap: 10, paddingHorizontal: 16, paddingBottom: 6 },
  summaryCard: { flex: 1, padding: 14, borderRadius: 12, backgroundColor: c.surfaceSecondary, gap: 6 },
  summaryLabel: { color: c.onSurfaceTertiary, fontSize: 12 },
  income: { color: c.brandPrimary, fontSize: 16, fontWeight: "700" },
  expense: { color: c.error },
  list: { padding: 16, gap: 12, paddingBottom: 32 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  description: { color: c.onSurface, fontWeight: "700", fontSize: 15 },
  amount: { color: c.brandPrimary, fontWeight: "700", fontSize: 14 },
  actions: { flexDirection: "row", gap: 18, marginTop: 4 },
  action: { color: c.brandPrimary, fontWeight: "600" },
  remove: { color: c.error, fontWeight: "600" },
  empty: { color: c.onSurfaceTertiary, textAlign: "center", padding: 24 },
  error: { color: c.error, paddingHorizontal: 16, paddingVertical: 8 },
  form: { padding: 16, gap: 16, paddingBottom: 40 },
}));
