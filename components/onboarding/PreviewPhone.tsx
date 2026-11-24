import { colors } from "@/constants/theme";
import { type ReactNode } from "react";
import { StyleSheet, View } from "react-native";

export function PreviewPhone({ children }: { children: ReactNode }) {
  return (
    <View style={styles.shell}>
      <View style={styles.screen}>
        <View style={styles.notch} />
        {children}
      </View>
    </View>
  );
}

export function ProfilePreview() {
  return (
    <PreviewPhone>
      <View style={styles.profile}>
        <View style={styles.avatar} />
        <View style={styles.name} />
        <View style={styles.city} />
        <View style={styles.live}>
          <View style={styles.liveDot} />
          <View style={styles.liveBar} />
        </View>
        <View style={styles.chips}>
          <View style={[styles.chip, { width: 54 }]} />
          <View style={[styles.chip, { width: 72 }]} />
        </View>
        <View style={styles.cardLine} />
        <View style={[styles.cardLine, { width: "70%" }]} />
      </View>
    </PreviewPhone>
  );
}

export function DealersPreview() {
  return (
    <PreviewPhone>
      <View style={styles.list}>
        <View style={styles.listTitle} />
        {["#0060F8", "#F87000", "#0A1B4A"].map((color) => (
          <View key={color} style={styles.row}>
            <View style={[styles.rowAvatar, { backgroundColor: color }]} />
            <View style={{ flex: 1 }}>
              <View style={styles.rowName} />
              <View style={styles.rowPreview} />
            </View>
            <View style={styles.rowDot} />
          </View>
        ))}
      </View>
    </PreviewPhone>
  );
}

export function ChatPreview() {
  return (
    <PreviewPhone>
      <View style={styles.chat}>
        <View style={styles.chatHead}>
          <View style={styles.chatTitle} />
          <View style={styles.callPill} />
        </View>
        <View style={styles.them} />
        <View style={[styles.them, { width: "62%" }]} />
        <View style={styles.mine} />
      </View>
    </PreviewPhone>
  );
}

const styles = StyleSheet.create({
  shell: {
    width: 210,
    height: 420,
    borderRadius: 36,
    padding: 8,
    backgroundColor: "#16181D",
  },
  screen: {
    flex: 1,
    borderRadius: 28,
    backgroundColor: colors.background,
    overflow: "hidden",
  },
  notch: {
    alignSelf: "center",
    width: 64,
    height: 14,
    marginTop: 8,
    borderRadius: 8,
    backgroundColor: "#16181D",
  },
  profile: {
    alignItems: "center",
    paddingTop: 18,
    paddingHorizontal: 18,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.brand,
  },
  name: {
    marginTop: 12,
    width: 96,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.brandInk,
  },
  city: {
    marginTop: 8,
    width: 64,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.textMuted,
    opacity: 0.45,
  },
  live: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#E7F8EF",
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.green,
  },
  liveBar: {
    width: 28,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.tealDark,
    opacity: 0.7,
  },
  chips: {
    marginTop: 16,
    flexDirection: "row",
    gap: 6,
  },
  chip: {
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.wash,
  },
  cardLine: {
    alignSelf: "stretch",
    marginTop: 14,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.washStrong,
  },
  list: {
    paddingTop: 16,
    paddingHorizontal: 12,
    gap: 10,
  },
  listTitle: {
    width: 52,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.brandInk,
    marginBottom: 4,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 8,
  },
  rowAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  rowName: {
    width: 72,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.brandInk,
  },
  rowPreview: {
    marginTop: 5,
    width: 96,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.textMuted,
    opacity: 0.4,
  },
  rowDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.brand,
  },
  chat: {
    paddingTop: 14,
    paddingHorizontal: 12,
  },
  chatHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  chatTitle: {
    width: 78,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.brandInk,
  },
  callPill: {
    width: 28,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.brand,
  },
  them: {
    alignSelf: "flex-start",
    width: "78%",
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.surface,
    marginBottom: 8,
  },
  mine: {
    alignSelf: "flex-end",
    width: "58%",
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.brand,
    marginTop: 4,
  },
});
