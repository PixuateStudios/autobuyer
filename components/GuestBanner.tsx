import { colors, fonts } from "@/constants/theme";
import { useAuth } from "@/lib/auth";
import { openCreateAccount } from "@/lib/guest";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

export function GuestBanner() {
  const { guest } = useAuth();
  if (!guest) return null;

  return (
    <View style={styles.wrap}>
      <Text style={styles.copy}>You’re previewing Carloop with sample activity.</Text>
      <TouchableOpacity onPress={openCreateAccount} hitSlop={8}>
        <Text style={styles.cta}>Create account</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginHorizontal: 20,
    marginBottom: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
    backgroundColor: colors.surface,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  copy: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 18,
    color: colors.textSecondary,
  },
  cta: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: colors.brand,
  },
});
