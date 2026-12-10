// Design tokens for the light and dark VetFlow themes..
//
// The keys match the "color" block of /app/design_guidelines.json. Fill the
// values from that file (or from the user's brand colors). Keep every key; do
// not add a second theme or colors file; do not write color literals in
// components.
//
// How the names work: a plain key is a background, and its `on` partner is the
// text or icon color that sits on top of it. Always use them as a pair.
//   <View style={{ backgroundColor: colors.brandPrimary }}>
//     <Text style={{ color: colors.onBrandPrimary }}>Continue</Text>
//   </View>
//
// Styling a screen or component: build the sheet with makeStyles so colors
// and layout live together and follow the active scheme:
//   const useStyles = makeStyles((colors) => ({
//     card: { backgroundColor: colors.surfaceSecondary, padding: 16 },
//     title: { color: colors.onSurfaceSecondary, fontSize: 16 },
//   }));
//   function Screen() {
//     const styles = useStyles();
//     return <View style={styles.card}><Text style={styles.title}>Hi</Text></View>;
//   }
// For color props that are not styles (icon color, placeholderTextColor,
// ActivityIndicator) read useTheme().colors inside the component.
// Never call StyleSheet.create with color values at module level; it cannot
// follow the scheme.
//
// The active preference is stored by ThemePreferenceProvider.
// Feel free to add as many new colors as you need to support the design guidelines.

import { useMemo } from "react";
import { Appearance, StyleSheet, useColorScheme, type ImageStyle, type TextStyle, type ViewStyle } from "react-native";
import { useThemePreference } from "@/src/theme-preference";

export type ColorScheme = "light" | "dark";

const light = {
  // ---------------------------------------------------------------------------
  // Surfaces: backgrounds, from the screen down to small fills.
  // Each `on` key is the text and icon color for that background.
  // ---------------------------------------------------------------------------
  surface: "#FDFCFA", // primary canvas, most of every screen
  onSurface: "#212529", // text and icons on the canvas
  surfaceSecondary: "#F4F1EA", // cards, sheets, list rows
  onSurfaceSecondary: "#343A40", // text and icons on cards, sheets, rows
  surfaceTertiary: "#EAE5DC", // input backgrounds, chips, deepest nesting
  onSurfaceTertiary: "#495057", // text on inputs and chips; also muted text
  surfaceInverse: "#1F2937", // tooltips, snackbars, anything popping against the theme
  onSurfaceInverse: "#FFFFFF", // text and icons on the inverse surface
  muted: "#6B7280", // subdued text on surface: captions, timestamps, placeholders

  // ---------------------------------------------------------------------------
  // Brand: the identity color and the fills built from it.
  // Neutral by default; replace with the design guidelines values.
  // ---------------------------------------------------------------------------
  brand: "#4A6B5D", // base hue, anchor only; Primary, Secondary, Tertiary are weights of it
  onBrand: "#FFFFFF", // text and icons placed directly on brand
  brandPrimary: "#4A6B5D", // primary CTA, active tab indicator, selected states
  onBrandPrimary: "#FFFFFF", // text and icons on brandPrimary
  brandSecondary: "#3D5A4E", // secondary CTA, less prominent accents
  onBrandSecondary: "#111827", // text and icons on brandSecondary
  brandTertiary: "#E2EBE6", // chips, tags, badges, subtle brand moments
  onBrandTertiary: "#2C443A", // text and icons on brandTertiary

  // ---------------------------------------------------------------------------
  // Status: semantic only, never decorative. Fill for badges, banners and
  // toasts; the `on` key is text on that fill. The plain key is also safe as
  // text on `surface`.
  // ---------------------------------------------------------------------------
  success: "#3B7A57",
  onSuccess: "#FFFFFF",
  warning: "#C27803",
  onWarning: "#FFFFFF",
  error: "#B83B3B",
  onError: "#FFFFFF",
  info: "#3B6E8C",
  onInfo: "#FFFFFF",

  // ---------------------------------------------------------------------------
  // Lines
  // ---------------------------------------------------------------------------
  border: "#E2DDD2", // hairline outline, 0.5pt or 1pt max: inputs, cards
  borderStrong: "#C8C0B2", // focus rings, selected outlines, 1.5pt max
  divider: "#EFECE4", // subtle list separators
};

export type ThemeColors = typeof light;

export const defaultScheme = "light" satisfies ColorScheme;

const dark: ThemeColors = {
  surface: "#111A20",
  onSurface: "#F4F7F5",
  surfaceSecondary: "#1C2930",
  onSurfaceSecondary: "#E5ECE9",
  surfaceTertiary: "#26363E",
  onSurfaceTertiary: "#C2CECA",
  surfaceInverse: "#F4F7F5",
  onSurfaceInverse: "#111A20",
  muted: "#A4B1AD",
  brand: "#86B49B",
  onBrand: "#102018",
  brandPrimary: "#86B49B",
  onBrandPrimary: "#102018",
  brandSecondary: "#A1C7B1",
  onBrandSecondary: "#15231B",
  brandTertiary: "#29483A",
  onBrandTertiary: "#D8EBDF",
  success: "#5CAB7A",
  onSuccess: "#0D2115",
  warning: "#D9A441",
  onWarning: "#251B08",
  error: "#E07878",
  onError: "#2A1010",
  info: "#70AFCB",
  onInfo: "#0E2028",
  border: "#35454D",
  borderStrong: "#52636A",
  divider: "#2B3940",
};

export const themes: { light: ThemeColors; dark: ThemeColors } = { light, dark };

// In-app theme toggle, only after `dark` exists in `themes`. Call
// setColorScheme("dark"), setColorScheme("light"), or setColorScheme(null) to
// follow the device. Every useTheme() consumer re-renders. Persisting the
// choice and re-applying it on launch is the toggle's job.
export function setColorScheme(scheme: ColorScheme | null) {
  // RN 0.86 re-reads the device scheme only for the literal "unspecified";
  // null would pin useColorScheme() to null and the app to light.
  Appearance.setColorScheme?.(scheme ?? "unspecified");
}

// Keep native surfaces (alerts, pickers, navigation chrome) on the schemes this
// app ships: light only forces light; once `dark` exists the device decides.
// Optional call because react-native-web does not implement it.
setColorScheme?.(themes.dark ? null : defaultScheme);

export function useTheme(): { scheme: ColorScheme; colors: ThemeColors } {
  const system = useColorScheme();
  const { preference } = useThemePreference();
  const systemScheme: ColorScheme = system === "dark" ? "dark" : defaultScheme;
  const scheme = preference === "system" ? systemScheme : preference;
  return { scheme, colors: themes[scheme] };
}

// Themed StyleSheet: returns a hook that builds the sheet from the active
// scheme's colors and memoizes it until the scheme changes.
export function makeStyles<T extends Record<string, ViewStyle | TextStyle | ImageStyle>>(
  factory: (colors: ThemeColors) => T,
): () => T {
  return function useStyles(): T {
    const { colors } = useTheme();
    return useMemo(() => StyleSheet.create(factory(colors)), [colors]);
  };
}
