import { colors, fonts } from "@/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export type InterestExtras = {
  fuel: string;
  transmission: string;
  drivetrain: string;
  engine: string;
  seats: string;
  color: string;
};

export const EMPTY_EXTRAS: InterestExtras = {
  fuel: "",
  transmission: "",
  drivetrain: "",
  engine: "",
  seats: "",
  color: "",
};

const ROWS: {
  key: keyof InterestExtras;
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  options?: string[];
  placeholder?: string;
}[] = [
  { key: "fuel", title: "Fuel type", icon: "flash-outline", options: ["Gas", "Diesel", "Hybrid", "Plug-in hybrid", "Electric"] },
  { key: "transmission", title: "Transmission", icon: "git-compare-outline", options: ["Automatic", "Manual"] },
  { key: "drivetrain", title: "Drivetrain", icon: "car-sport-outline", options: ["AWD", "FWD", "RWD", "4WD"] },
  { key: "engine", title: "Engine", icon: "cog-outline", placeholder: "2.5L, turbo…" },
  { key: "seats", title: "Seats", icon: "people-outline", options: ["2", "4", "5", "6", "7", "8"] },
  { key: "color", title: "Colour", icon: "color-palette-outline", placeholder: "White, black, any…" },
];

export function extraCount(extras: InterestExtras) {
  return Object.values(extras).filter((value) => value.trim()).length;
}

export function InterestMoreSheet({
  open,
  extras,
  onChange,
  onClose,
}: {
  open: boolean;
  extras: InterestExtras;
  onChange: (next: InterestExtras) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [expanded, setExpanded] = useState<keyof InterestExtras | null>(null);

  function pick(key: keyof InterestExtras, value: string) {
    onChange({ ...extras, [key]: extras[key] === value ? "" : value });
  }

  return (
    <Modal visible={open} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.wrap}>
        <Pressable style={styles.dim} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={styles.handle} />
          <View style={styles.head}>
            <Text style={styles.title}>More details</Text>
            <TouchableOpacity onPress={onClose}>
              <Text style={styles.done}>Done</Text>
            </TouchableOpacity>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {ROWS.map((row) => {
              const value = extras[row.key];
              const isOpen = expanded === row.key;
              return (
                <View key={row.key} style={styles.block}>
                  <TouchableOpacity style={styles.row} onPress={() => setExpanded(isOpen ? null : row.key)} activeOpacity={0.8}>
                    <Ionicons name={row.icon} size={18} color={colors.brandInk} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowTitle}>{row.title}</Text>
                      {value ? <Text style={styles.rowValue}>{value}</Text> : null}
                    </View>
                    <Ionicons name={isOpen ? "chevron-up" : "chevron-forward"} size={16} color={colors.textMuted} />
                  </TouchableOpacity>
                  {isOpen && row.options ? (
                    <View style={styles.options}>
                      {row.options.map((option) => {
                        const on = value === option;
                        return (
                          <TouchableOpacity key={option} style={[styles.option, on && styles.optionOn]} onPress={() => pick(row.key, option)}>
                            <Text style={[styles.optionText, on && styles.optionTextOn]}>{option}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  ) : null}
                  {isOpen && row.placeholder ? (
                    <TextInput
                      style={styles.field}
                      value={value}
                      onChangeText={(next) => onChange({ ...extras, [row.key]: next })}
                      placeholder={row.placeholder}
                      placeholderTextColor={colors.textMuted}
                    />
                  ) : null}
                </View>
              );
            })}
            {extraCount(extras) ? (
              <TouchableOpacity onPress={() => onChange(EMPTY_EXTRAS)}>
                <Text style={styles.clear}>Clear</Text>
              </TouchableOpacity>
            ) : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, justifyContent: "flex-end" },
  dim: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(11,18,32,0.45)" },
  sheet: {
    maxHeight: "82%",
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  handle: { alignSelf: "center", width: 36, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: 10 },
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  title: { fontFamily: fonts.displaySemi, fontSize: 20, color: colors.text },
  done: { fontFamily: fonts.semibold, fontSize: 16, color: colors.brand },
  block: { borderBottomWidth: 1, borderBottomColor: colors.border },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14 },
  rowTitle: { fontFamily: fonts.semibold, fontSize: 16, color: colors.text },
  rowValue: { fontFamily: fonts.regular, fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  options: { flexDirection: "row", flexWrap: "wrap", gap: 6, paddingBottom: 12 },
  option: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.chipBorder,
    backgroundColor: colors.background,
    paddingHorizontal: 12,
    height: 34,
    justifyContent: "center",
  },
  optionOn: { backgroundColor: colors.brand, borderColor: colors.brand },
  optionText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.textSecondary },
  optionTextOn: { color: colors.onBrand },
  field: {
    height: 46,
    borderRadius: 12,
    backgroundColor: colors.background,
    color: colors.text,
    paddingHorizontal: 12,
    marginBottom: 12,
    fontFamily: fonts.regular,
  },
  clear: { fontFamily: fonts.semibold, color: colors.textMuted, textAlign: "center", paddingVertical: 16 },
});
