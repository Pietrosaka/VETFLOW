import { useRouter } from "expo-router";
import { Pressable, ScrollView, Text, View } from "react-native";

import { BodyText, Card, Screen } from "@/src/components/ui";
import { makeStyles } from "@/src/theme";

const LINKS = [
  { title: "Lembretes", description: "Acompanhe vacinas, retornos e tarefas.", route: "/reminders" },
  { title: "Relatórios clínicos", description: "Exporte atendimentos, prontuários, vacinas e tratamentos para Excel.", route: "/reports" },
  { title: "Financeiro", description: "Receitas, despesas e pagamentos.", route: "/finance" },
  { title: "Configurações da clínica", description: "Dados e preferências da clínica.", route: "/settings" },
] as const;

export default function More() {
  const s = useStyles();
  const router = useRouter();
  return (
    <Screen>
      <ScrollView contentContainerStyle={s.body}>
        <Text style={s.title}>Mais opções</Text>
        {LINKS.map((link) => (
          <Pressable key={link.route} onPress={() => router.push(link.route)}>
            <Card>
              <View style={s.row}>
                <View style={{ flex: 1 }}>
                  <Text style={s.cardTitle}>{link.title}</Text>
                  <BodyText muted>{link.description}</BodyText>
                </View>
                <Text style={s.arrow}>›</Text>
              </View>
            </Card>
          </Pressable>
        ))}
      </ScrollView>
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  body: { padding: 16, gap: 12, paddingBottom: 36 },
  title: { color: c.onSurface, fontSize: 24, fontWeight: "700", marginBottom: 4 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  cardTitle: { color: c.onSurface, fontSize: 16, fontWeight: "700", marginBottom: 4 },
  arrow: { fontSize: 30, color: c.brandPrimary },
}));
