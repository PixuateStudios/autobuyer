import { colors } from "@/constants/theme";
import { StyleSheet } from "react-native";

export const onboardingStyles = StyleSheet.create({
  onboardingPage: {
    width: "100%",
    height: "100%",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    padding: 20,
  },
  footer: {
    width: "100%",
    height: 150,
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
  },
  nextButton: {
    width: "100%",
    height: 58,
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.brand,
    borderRadius: 16,
  },
  previewWindow: {
    width: "100%",
    borderRadius: 25,
    backgroundColor: colors.wash,
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
});
