import { colors, fonts } from "@/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import { useState, type ReactNode } from "react";
import { Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from "react-native";

export function InfoTip({ title, body }: { title: string; body: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <TouchableOpacity onPress={() => setOpen(true)} hitSlop={10} accessibilityLabel={title}>
        <Ionicons name="information-circle-outline" size={18} color={colors.brand} />
      </TouchableOpacity>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.scrim} onPress={() => setOpen(false)}>
          <Pressable style={styles.card} onPress={() => undefined}>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.body}>{body}</Text>
            <TouchableOpacity style={styles.btn} onPress={() => setOpen(false)}>
              <Text style={styles.btnLabel}>Got it</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

export function InfoRow({ children, title, body }: { children: ReactNode; title: string; body: string }) {
  return (
    <View style={styles.row}>
      {children}
      <InfoTip title={title} body={body} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  scrim: {
    flex: 1,
    backgroundColor: "rgba(6,16,42,0.45)",
    justifyContent: "center",
    padding: 28,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 20,
  },
  title: {
    fontFamily: fonts.displaySemi,
    fontSize: 18,
    color: colors.text,
  },
  body: {
    marginTop: 8,
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: colors.textSecondary,
  },
  btn: {
    marginTop: 16,
    alignSelf: "flex-end",
  },
  btnLabel: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    color: colors.brand,
  },
});
