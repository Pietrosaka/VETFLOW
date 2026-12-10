import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Appearance } from "react-native";

import { storage } from "@/src/utils/storage";

export type ThemePreference = "system" | "light" | "dark";

const STORAGE_KEY = "theme_preference";
type ThemePreferenceContextValue = {
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => Promise<void>;
};

const ThemePreferenceContext = createContext<ThemePreferenceContextValue>({
  preference: "system",
  setPreference: async () => {
    throw new Error("ThemePreferenceProvider não está montado.");
  },
});

export function ThemePreferenceProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>("system");

  useEffect(() => {
    let active = true;
    const load = async () => {
      const saved = await storage.getItem<ThemePreference>(STORAGE_KEY, "system");
      const next: ThemePreference = saved === "light" || saved === "dark" ? saved : "system";
      if (!active) return;
      setPreferenceState(next);
      Appearance.setColorScheme?.(next === "system" ? "unspecified" : next);
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const setPreference = useCallback(async (next: ThemePreference) => {
    const saved = await storage.setItem(STORAGE_KEY, next);
    if (!saved) throw new Error("Não foi possível salvar a preferência de tema.");
    setPreferenceState(next);
    Appearance.setColorScheme?.(next === "system" ? "unspecified" : next);
  }, []);
  const value = useMemo(() => ({ preference, setPreference }), [preference, setPreference]);

  return <ThemePreferenceContext.Provider value={value}>{children}</ThemePreferenceContext.Provider>;
}

export function useThemePreference() {
  return useContext(ThemePreferenceContext);
}
