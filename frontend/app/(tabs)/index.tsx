import { useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api } from "@/src/api";
import { useAuth } from "@/src/auth";
import { makeStyles } from "@/src/theme";

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export default function Dashboard() {
  const s = useStyles();
  const { user, logout } = useAuth();
  const { data, isLoading, isError, refetch, isRefetching } = useQuery({ queryKey: ["dashboard"], queryFn: () => api("/dashboard") });

  return (
    <SafeAreaView style={s.screen} edges={["top"]}>
      <View style={s.header}>
        <Text style={s.hello}>Olá, {user?.name?.split(" ")[0]}</Text>
        <Pressable testID={"logout-button"} onPress={logout}><Text style={s.link}>Sair</Text></Pressable>
      </View>
      {isLoading ? (
        <ActivityIndicator style={{ marginTop: 48 }} />
      ) : isError ? (
        <Pressable testID="dashboard-retry-button" onPress={() => refetch()} style={s.err}><Text style={s.errTxt}>Não deu pra carregar o dia. Toque pra tentar de novo.</Text></Pressable>
      ) : (
        <ScrollView contentContainerStyle={s.body} refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); }} />}>
          <View style={s.stats}>
            {[["Hoje", data.stats.appointments_today], ["Pets", data.stats.pets], ["Receita do mês", brl(data.stats.month_revenue)]].map(([l, v]) => (
              <View key={String(l)} style={s.stat}><Text style={s.statV}>{v}</Text><Text style={s.statL}>{l}</Text></View>
            ))}
          </View>
          <Text style={s.h2}>Atendimentos de hoje</Text>
          {data.today_appointments.length === 0 && <Text style={s.empty}>Nenhum atendimento marcado pra hoje.</Text>}
          {data.today_appointments.map((a: any) => (
            <View key={a.id} testID={`appointment-card-${a.id}`} style={s.card}>
              <Text style={s.time}>{dayjs(a.starts_at).format("HH:mm")}</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.cardT}>{a.pet_name}</Text>
                <Text style={s.cardS}>{a.tutor_name}</Text>
              </View>
            </View>
          ))}
          <Text style={s.h2}>Lembretes pendentes ({data.pending_reminders_count})</Text>
          {data.pending_reminders.length === 0 && <Text style={s.empty}>Tudo em dia.</Text>}
          {data.pending_reminders.map((r: any) => (
            <View key={r.id} style={s.card}>
              <View style={{ flex: 1 }}>
                <Text style={s.cardT}>{r.title}</Text>
                <Text style={s.cardS}>{[r.pet_name, r.due_date && dayjs(r.due_date).format("DD/MM")].filter(Boolean).join(" · ")}</Text>
              </View>
            </View>
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.surface },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 16 },
  hello: { fontSize: 24, fontWeight: "700", color: c.onSurface },
  link: { color: c.brandPrimary, fontSize: 14, padding: 8 },
  body: { padding: 16, gap: 12, paddingBottom: 32 },
  stats: { flexDirection: "row", gap: 8 },
  stat: { flex: 1, backgroundColor: c.surfaceSecondary, borderRadius: 12, padding: 12 },
  statV: { fontSize: 16, fontWeight: "700", color: c.brandPrimary },
  statL: { fontSize: 12, color: c.onSurfaceTertiary },
  h2: { fontSize: 16, fontWeight: "600", color: c.onSurface, marginTop: 8 },
  empty: { color: c.onSurfaceTertiary, fontSize: 14 },
  card: { flexDirection: "row", gap: 12, alignItems: "center", backgroundColor: c.surfaceSecondary, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: c.border },
  time: { fontSize: 16, fontWeight: "700", color: c.brandPrimary },
  cardT: { fontSize: 16, color: c.onSurface },
  cardS: { fontSize: 12, color: c.onSurfaceTertiary },
  err: { margin: 16, padding: 16, borderRadius: 12, borderWidth: 1, borderColor: c.error },
  errTxt: { color: c.error },
}));
