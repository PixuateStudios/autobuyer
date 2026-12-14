import { colors, fonts } from "@/constants/theme";
import { meetUrl, publishMeetCard, type MeetCard } from "@/lib/meet";
import { useAuth } from "@/lib/auth";
import { useBuyer } from "@/lib/buyerProfile";
import { Ionicons } from "@expo/vector-icons";
import qrcode from "qrcode-generator";
import { useEffect, useState } from "react";
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";

function qrPath(value: string) {
  const qr = qrcode(0, "M");
  qr.addData(value);
  qr.make();
  const count = qr.getModuleCount();
  let path = "";
  for (let row = 0; row < count; row += 1) {
    for (let col = 0; col < count; col += 1) {
      if (qr.isDark(row, col)) path += `M${col} ${row}h1v1h-1z`;
    }
  }
  return { path, count };
}

function MeetQr({ value }: { value: string }) {
  const { path, count } = qrPath(value);
  const quiet = 4;
  return (
    <Svg width={280} height={280} viewBox={`${-quiet} ${-quiet} ${count + quiet * 2} ${count + quiet * 2}`}>
      <Path d={path} fill={colors.text} />
    </Svg>
  );
}

export function FloorCodeSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { profile } = useBuyer();
  const [card, setCard] = useState<MeetCard | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || !user) return;
    let cancelled = false;
    setError("");
    publishMeetCard(user.uid, profile)
      .then((next) => {
        if (!cancelled) setCard(next);
      })
      .catch(() => {
        if (!cancelled) setError("Couldn’t make your code. Check your connection and try again.");
      });
    return () => {
      cancelled = true;
    };
  }, [open, profile, user]);

  return (
    <Modal visible={open} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.screen, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 20 }]}>
        <Pressable style={styles.close} onPress={onClose} hitSlop={10}>
          <Ionicons name="close" size={26} color={colors.text} />
        </Pressable>
        <Text style={styles.title}>Show this at the desk</Text>
        <Text style={styles.body}>
          A salesperson scans once. If they need the sales app, this same code waits for them through install and signup.
        </Text>
        <View style={styles.frame}>
          {card ? <MeetQr value={meetUrl(card)} /> : error ? null : <ActivityIndicator color={colors.brand} />}
        </View>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {card ? (
          <Text style={styles.name}>
            {card.firstName}
            {card.lookingFor ? ` · ${card.lookingFor}` : ""}
          </Text>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 24,
  },
  close: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    marginTop: 8,
    fontFamily: fonts.displaySemi,
    fontSize: 28,
    lineHeight: 34,
    color: colors.text,
  },
  body: {
    marginTop: 8,
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: colors.textSecondary,
  },
  frame: {
    marginTop: 28,
    alignSelf: "center",
    width: 300,
    height: 300,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },
  name: {
    marginTop: 16,
    textAlign: "center",
    fontFamily: fonts.semibold,
    fontSize: 16,
    color: colors.text,
  },
  error: {
    marginTop: 16,
    textAlign: "center",
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.red,
  },
});
