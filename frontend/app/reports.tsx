import dayjs from "dayjs";
import { useState } from "react";
import { ActivityIndicator, Platform, Text, View } from "react-native";

import { apiDownload } from "@/src/api";
import { Button, PageHeader, Screen } from "@/src/components/ui";
import { makeStyles } from "@/src/theme";

export default function Reports() {
  const s = useStyles();
  const [fromDate, setFromDate] = useState(dayjs().startOf("month").format("YYYY-MM-DD"));
  const [toDate, setToDate] = useState(dayjs().format("YYYY-MM-DD"));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const exportReport = async () => {
    setError("");
    setMessage("");
    if (fromDate && toDate && fromDate > toDate) {
      setError("A data inicial deve ser anterior à data final.");
      return;
    }
    if (Platform.OS !== "web") {
      setError("A exportação XLSX está disponível na versão web.");
      return;
    }
    setBusy(true);
    try {
      const params = new URLSearchParams();
      if (fromDate) params.set("from_date", fromDate);
      if (toDate) params.set("to_date", toDate);
      await apiDownload(`/reports/clinical.xlsx?${params.toString()}`, `vetflow-relatorio-clinico-${fromDate || "inicio"}-${toDate || "hoje"}.xlsx`);
      setMessage("Relatório exportado para Excel.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível exportar o relatório.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <PageHeader title="Relatórios clínicos" />
      <View style={s.content}>
        <Text style={s.heading}>Exportar dados veterinários</Text>
        <Text style={s.description}>Gere uma planilha com atendimentos, prontuários, vacinas e tratamentos no período selecionado.</Text>
        <View style={s.dateRow}>
          <View style={s.dateField}>
            <Text style={s.label}>De</Text>
            {Platform.OS === "web" ? (
              <input aria-label="Data inicial" type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} style={dateInputStyle} />
            ) : (
              <Text style={s.dateValue}>{dayjs(fromDate).format("DD/MM/YYYY")}</Text>
            )}
          </View>
          <View style={s.dateField}>
            <Text style={s.label}>Até</Text>
            {Platform.OS === "web" ? (
              <input aria-label="Data final" type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} style={dateInputStyle} />
            ) : (
              <Text style={s.dateValue}>{dayjs(toDate).format("DD/MM/YYYY")}</Text>
            )}
          </View>
        </View>
        {busy ? <ActivityIndicator style={{ marginVertical: 14 }} /> : <Button label="Exportar XLSX" onPress={exportReport} />}
        {!!message && <Text style={s.success}>{message}</Text>}
        {!!error && <Text style={s.error}>{error}</Text>}
      </View>
    </Screen>
  );
}

const dateInputStyle = { minHeight: 44, width: "100%", borderRadius: 10, border: "1px solid #E2DDD2", background: "#F4F1EA", padding: "0 12px", color: "#212529", fontSize: 14, boxSizing: "border-box" as const };

const useStyles = makeStyles((c) => ({
  content: { width: "100%", maxWidth: 900, alignSelf: "center", paddingHorizontal: 20, paddingTop: 20, gap: 14 },
  heading: { color: c.onSurface, fontSize: 20, fontWeight: "700" },
  description: { color: c.onSurfaceTertiary, fontSize: 14, lineHeight: 21 },
  dateRow: { flexDirection: "row", gap: 12, flexWrap: "wrap", marginVertical: 4 },
  dateField: { flex: 1, minWidth: 220, gap: 6 },
  label: { color: c.onSurface, fontSize: 13, fontWeight: "600" },
  dateValue: { color: c.onSurface, fontSize: 15, paddingVertical: 12 },
  success: { color: c.success, paddingVertical: 8 },
  error: { color: c.error, paddingVertical: 8 },
}));