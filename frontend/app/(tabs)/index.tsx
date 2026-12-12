import { useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api } from "@/src/api";
import { useAuth } from "@/src/auth";
import { makeStyles, useTheme } from "@/src/theme";
import { professionalName } from "@/src/utils/name";

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const statusLabel = (status: string) => ({ agendado: "Agendada", confirmado: "Confirmada", concluido: "Concluída", cancelado: "Cancelada" } as Record<string, string>)[status] ?? status;

export default function Dashboard() {
  const s = useStyles();
  const { colors } = useTheme();
  const router = useRouter();
  const { user, logout } = useAuth();
  const { data, isLoading, isError, refetch, isRefetching } = useQuery({ queryKey: ["dashboard"], queryFn: () => api("/dashboard"), refetchInterval: 30_000 });
  const greeting = professionalName(user?.name);

  return (
    <SafeAreaView style={s.screen} edges={["top"]}>
      <LinearGradient colors={[colors.brandPrimary, colors.info]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.hero}>
        <View style={s.header}>
          <View>
            <Text style={s.eyebrow}>VETFLOW · GESTÃO VETERINÁRIA</Text>
            <Text style={s.hello}>
              Olá, {greeting.firstName ? `${greeting.title} ${greeting.firstName}` : greeting.title}
            </Text>
          </View>
          <Pressable testID={"logout-button"} onPress={logout}><Text style={s.link}>Sair</Text></Pressable>
        </View>
        <View style={s.shortcuts}>
          <Pressable onPress={() => router.push("/(tabs)/appointments")} style={s.shortcut}><Text style={s.shortcutText}>+ Agendar consulta</Text></Pressable>
          <Pressable onPress={() => router.push("/(tabs)/appointments")} style={s.shortcut}><Text style={s.shortcutText}>Abrir agenda</Text></Pressable>
          <Pressable onPress={() => router.push("/(tabs)/more")} style={s.shortcut}><Text style={s.shortcutText}>Ver módulos</Text></Pressable>
        </View>
      </LinearGradient>
      {isLoading ? (
        <ActivityIndicator style={{ marginTop: 48 }} />
      ) : isError ? (
        <Pressable testID="dashboard-retry-button" onPress={() => refetch()} style={s.err}><Text style={s.errTxt}>Não deu pra carregar o dia. Toque pra tentar de novo.</Text></Pressable>
      ) : (
        <ScrollView contentContainerStyle={s.body} refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); }} />}>
          <View style={s.stats}>
            {[["Hoje", data.stats.appointments_today], ["Pets", data.stats.pets], ["Receita do mês", brl(data.stats.month_revenue)]].map(([l, v], i) => (
              <View key={String(l)} style={[s.stat, i === 1 && s.statPets, i === 2 && s.statRevenue]}>
                <Text style={[s.statV, i === 1 && s.statPetsValue, i === 2 && s.statRevenueValue]}>{v}</Text>
                <Text style={[s.statL, i === 2 && s.statRevenueLabel]}>{l}</Text>
              </View>
            ))}
          </View>
          <View style={s.statusStats}>
            {[["Agendadas", data.appointment_counts.agendado], ["Confirmadas", data.appointment_counts.confirmado], ["Concluídas", data.appointment_counts.concluido], ["Canceladas", data.appointment_counts.cancelado]].map(([label, count]) => (
              <View key={String(label)} style={s.statusStat}>
                <Text style={s.statusCount}>{count}</Text>
                <Text style={s.statusLabel}>{label}</Text>
              </View>
            ))}
          </View>
          <Text style={s.h2}>Pendentes de confirmação ({data.pending_confirmation_count})</Text>
          <Text style={s.h2}>Atendimentos de hoje</Text>
          {data.today_appointments.length === 0 && <Text style={s.empty}>Nenhum atendimento marcado pra hoje.</Text>}
          {data.today_appointments.map((a: any) => (
            <Pressable key={a.id} testID={`appointment-card-${a.id}`} accessibilityRole="button" onPress={() => router.push(`/appointment/${a.id}`)} style={s.card}>
              <Text style={s.time}>{dayjs(a.starts_at).format("HH:mm")}</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.cardT}>{a.pet_name}</Text>
                <Text style={s.cardS}>{a.tutor_name}</Text>
              </View>
                <Text style={s.cardS}>{statusLabel(a.status)}</Text>
            </Pressable>
          ))}
          <Text style={s.h2}>Próximas consultas</Text>
          {data.next_appointments.length === 0 && <Text style={s.empty}>Nenhuma consulta futura.</Text>}
          {data.next_appointments.map((a: any) => (
            <Pressable key={a.id} accessibilityRole="button" onPress={() => router.push(`/appointment/${a.id}`)} style={s.card}>
              <Text style={s.time}>{dayjs(a.starts_at).format("DD/MM HH:mm")}</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.cardT}>{a.pet_name}</Text>
                <Text style={s.cardS}>{a.tutor_name}</Text>
              </View>
                <Text style={s.cardS}>{statusLabel(a.status)}</Text>
            </Pressable>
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
  hero: { padding: 16, paddingTop: 24, paddingBottom: 18, borderBottomLeftRadius: 22, borderBottomRightRadius: 22 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  eyebrow: { fontSize: 10, fontWeight: "700", letterSpacing: 1.2, color: c.onBrandPrimary, opacity: 0.8, marginBottom: 5 },
  hello: { fontSize: 25, fontWeight: "700", color: c.onBrandPrimary },
  link: { color: c.onBrandPrimary, fontSize: 14, padding: 8 },
  shortcuts: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 18 },
  shortcut: { backgroundColor: c.brandTertiary, borderWidth: 1, borderColor: c.brandTertiary, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9 },
  shortcutText: { color: c.onBrandTertiary, fontSize: 12, fontWeight: "600" },
  body: { padding: 16, gap: 12, paddingBottom: 32 },
  stats: { flexDirection: "row", gap: 8 },
  statusStats: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  statusStat: { flexGrow: 1, flexBasis: "22%", backgroundColor: c.surfaceSecondary, borderRadius: 12, padding: 10, borderWidth: 1, borderColor: c.border },
  statusCount: { fontSize: 17, fontWeight: "700", color: c.brandPrimary },
  statusLabel: { fontSize: 11, color: c.onSurfaceTertiary },
  stat: { flex: 1, backgroundColor: c.surfaceSecondary, borderRadius: 12, padding: 12 },
  statPets: { backgroundColor: c.brandTertiary },
  statRevenue: { backgroundColor: c.info },
  statV: { fontSize: 16, fontWeight: "700", color: c.brandPrimary },
  statPetsValue: { color: c.onBrandTertiary },
  statRevenueValue: { color: c.onInfo },
  statL: { fontSize: 12, color: c.onSurfaceTertiary },
  statRevenueLabel: { color: c.onInfo, opacity: 0.9 },
  h2: { fontSize: 16, fontWeight: "600", color: c.onSurface, marginTop: 8 },
  empty: { color: c.onSurfaceTertiary, fontSize: 14 },
  card: { flexDirection: "row", gap: 12, alignItems: "center", backgroundColor: c.surfaceSecondary, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: c.border },
  time: { fontSize: 16, fontWeight: "700", color: c.brandPrimary },
  cardT: { fontSize: 16, color: c.onSurface },
  cardS: { fontSize: 12, color: c.onSurfaceTertiary },
  err: { margin: 16, padding: 16, borderRadius: 12, borderWidth: 1, borderColor: c.error },
  errTxt: { color: c.error },
}));
