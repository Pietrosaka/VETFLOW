import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useRouter } from "expo-router";
import { ActivityIndicator, FlatList, Linking, Pressable, RefreshControl, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { api } from "@/src/api";
import { makeStyles, useTheme } from "@/src/theme";
import { formatBrazilianPhone } from "@/src/utils/phone";

export default function Tutors() {
  const s = useStyles();
  const { colors } = useTheme();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const { data, isLoading, isError, refetch, isRefetching } = useQuery({
    queryKey: ["tutors", search],
    queryFn: () => api<any[]>(`/tutors?search=${encodeURIComponent(search)}`),
  });
  const whats = (phone: string) => Linking.openURL(`https://wa.me/55${phone.replace(/\D/g, "")}`);

  return (
    <SafeAreaView style={s.screen} edges={["top"]}>
      <View style={s.head}>
        <View style={s.titleRow}>
          <Text style={s.title}>Tutores</Text>
          <Pressable testID="tutors-create-button" style={s.btn} onPress={() => router.push({ pathname: "/tutor/[id]", params: { id: "new" } })}>
            <Text style={s.btnT}>+ Novo tutor</Text>
          </Pressable>
        </View>
        <TextInput testID="tutors-search-input" style={s.input} placeholder="Buscar tutor" placeholderTextColor={colors.onSurfaceTertiary} value={search} onChangeText={setSearch} />
      </View>
      {isLoading ? <ActivityIndicator style={{ marginTop: 32 }} /> : isError ? (
        <Pressable testID="tutors-retry-button" onPress={() => refetch()}><Text style={s.err}>Falha ao carregar os tutores. Toque pra tentar de novo.</Text></Pressable>
      ) : (
        <FlatList
          data={data}
          keyExtractor={(t) => t.id}
          contentContainerStyle={{ padding: 16, gap: 12 }}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); }} />}
          ListEmptyComponent={<Text style={s.empty}>Nenhum tutor cadastrado ainda.</Text>}
          renderItem={({ item }) => (
            <Pressable testID={`tutor-card-${item.id}`} style={s.card} onPress={() => router.push({ pathname: "/tutor/[id]", params: { id: item.id } })}>
              <View style={{ flex: 1 }}>
                <Text style={s.name}>{item.name}</Text>
                <Text style={s.meta}>{formatBrazilianPhone(item.phone)} · {item.pet_count} pet(s)</Text>
                <Text style={s.open}>Ver cadastro ›</Text>
              </View>
              {!!item.phone && (
                <Pressable testID={`tutor-whatsapp-${item.id}`} style={s.btn} onPress={(event) => { event.stopPropagation(); whats(item.phone); }}>
                  <Text style={s.btnT}>WhatsApp</Text>
                </Pressable>
              )}
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.surface },
  head: { padding: 16, gap: 12 },
  title: { fontSize: 24, fontWeight: "700", color: c.onSurface },
  titleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  input: { height: 48, borderRadius: 12, backgroundColor: c.surfaceTertiary, paddingHorizontal: 16, color: c.onSurface },
  card: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: c.surfaceSecondary, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: c.border },
  name: { fontSize: 16, fontWeight: "600", color: c.onSurface },
  meta: { fontSize: 12, color: c.onSurfaceTertiary },
  open: { color: c.brandPrimary, fontSize: 12, marginTop: 4 },
  btn: { height: 44, paddingHorizontal: 16, borderRadius: 12, backgroundColor: c.brandPrimary, justifyContent: "center" },
  btnT: { color: c.onBrandPrimary, fontSize: 14, fontWeight: "600" },
  empty: { textAlign: "center", color: c.onSurfaceTertiary, marginTop: 32 },
  err: { margin: 16, color: c.error },
}));
