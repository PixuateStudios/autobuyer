import { colors, fonts } from "@/constants/theme";
import { useCall } from "@/lib/calling";
import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export function IncomingCallOverlay() {
  const insets = useSafeAreaInsets();
  const { incoming, answerCall, declineCall } = useCall();

  if (!incoming) return null;

  return (
    <View style={[styles.wrap, { top: insets.top + 8 }]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.kicker}>Incoming call</Text>
        <Text style={styles.name} numberOfLines={2}>
          {incoming.callerName} is calling you
        </Text>
      </View>
      <TouchableOpacity style={[styles.round, styles.decline]} onPress={() => declineCall(incoming.id)}>
        <Ionicons name="call" size={18} color="#fff" style={{ transform: [{ rotate: "135deg" }] }} />
      </TouchableOpacity>
      <TouchableOpacity style={[styles.round, styles.answer]} onPress={() => answerCall(incoming)}>
        <Ionicons name="call" size={18} color="#fff" />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    left: 12,
    right: 12,
    zIndex: 50,
    backgroundColor: "#0F172A",
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
  kicker: {
    fontFamily: fonts.semibold,
    fontSize: 11,
    letterSpacing: 0.8,
    color: "#94A3B8",
    textTransform: "uppercase",
  },
  name: {
    fontFamily: fonts.bold,
    fontSize: 16,
    color: "#fff",
    marginTop: 2,
  },
  round: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  decline: { backgroundColor: colors.red },
  answer: { backgroundColor: colors.green },
});
