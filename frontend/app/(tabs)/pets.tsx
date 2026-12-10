import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { api } from "@/src/api";
import { makeStyles, useTheme } from "@/src/theme";

const FILTERS = [["todos", "Todos"], ["cao", "Cães"], ["gato", "Gatos"], ["outro", "Outros"]] as const;

export default function Pets() {
  const s = useStyles();
  const { colors } = useTheme();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [species, setSpecies] = useState("todos");
  const { data, isLoading, isError, refetch, isRefetching } = useQuery({
    queryKey: ["pets", search, species],
    queryFn: () => api<any[]>(`/pets?species=${species}&search=${encodeURIComponent(search)}`),
  });

  return (
    <SafeAreaView style={s.screen} edges={["top"]}>
      <View style={s.head}>
        <View style={s.titleRow}>
          <Text style={s.title}>Pets</Text>
          <Pressable testID="pets-create-button" style={s.addButton} onPress={() => router.push({ pathname: "/pet/[id]", params: { id: "new" } })}>
            <Text style={s.addText}>+ Novo pet</Text>
          </Pressable>
        </View>
        <TextInput testID="pets-search-input" style={s.input} placeholder="Buscar pet" placeholderTextColor={colors.onSurfaceTertiary} value={search} onChangeText={setSearch} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ height: 56 }} contentContainerStyle={s.chips}>
          {FILTERS.map(([k, l]) => (
            <Pressable key={k} testID={`pets-filter-${k}`} onPress={() => setSpecies(k)} style={[s.chip, species === k && s.chipOn]}>
              <Text style={[s.chipT, species === k && s.chipTOn]}>{l}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
      {isLoading ? <ActivityIndicator style={{ marginTop: 32 }} /> : isError ? (
        <Pressable testID="pets-retry-button" onPress={() => refetch()}><Text style={s.err}>Falha ao carregar os pets. Toque pra tentar de novo.</Text></Pressable>
      ) : (
        <FlatList
          data={data}
          numColumns={2}
          keyExtractor={(p) => p.id}
          columnWrapperStyle={{ gap: 12 }}
          contentContainerStyle={{ padding: 16, gap: 12 }}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); }} />}
          ListEmptyComponent={<Text style={s.empty}>Nenhum pet por aqui ainda.</Text>}
          renderItem={({ item }) => (
            <Pressable testID={`pet-card-${item.id}`} style={s.card} onPress={() => router.push({ pathname: "/pet/[id]", params: { id: item.id } })}>
              <Text style={s.name}>{item.name}</Text>
              <Text style={s.meta}>{[item.breed, item.weight && `${item.weight} kg`].filter(Boolean).join(" · ") || item.species}</Text>
              <Text style={s.meta}>Tutor: {item.tutor_name}</Text>
              <Text style={s.open}>Ver prontuário ›</Text>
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
  addButton: { backgroundColor: c.brandPrimary, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10 },
  addText: { color: c.onBrandPrimary, fontWeight: "600", fontSize: 13 },
  input: { height: 48, borderRadius: 12, backgroundColor: c.surfaceTertiary, paddingHorizontal: 16, color: c.onSurface },
  chips: { gap: 8, paddingVertical: 10, alignItems: "center" },
  chip: { height: 36, paddingHorizontal: 16, borderRadius: 999, justifyContent: "center", flexShrink: 0, backgroundColor: c.surfaceTertiary, borderWidth: 1, borderColor: c.surfaceTertiary },
  chipOn: { borderColor: c.brandPrimary },
  chipT: { color: c.onSurfaceTertiary, fontSize: 14 },
  chipTOn: { color: c.brandPrimary },
  card: { flex: 1, backgroundColor: c.surfaceSecondary, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: c.border, gap: 4 },
  name: { fontSize: 16, fontWeight: "600", color: c.onSurface },
  meta: { fontSize: 12, color: c.onSurfaceTertiary },
  open: { marginTop: 6, color: c.brandPrimary, fontSize: 12, fontWeight: "600" },
  empty: { textAlign: "center", color: c.onSurfaceTertiary, marginTop: 32 },
  err: { margin: 16, color: c.error },
}));
