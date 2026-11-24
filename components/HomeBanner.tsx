import { BrandLogo, BRAND_LOGO_HEIGHT, TAB_HEADER_PAD_TOP, TAB_HEADER_PAD_X } from "@/components/ScreenHeader";
import { fonts } from "@/constants/theme";
import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const HERO = require("@/assets/images/home-hero-cars.png");
const SLOGAN = "Let dealers find you.";

export function HomeBanner() {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.root, { paddingTop: insets.top + TAB_HEADER_PAD_TOP }]}>
      <View style={styles.logoRow}>
        <BrandLogo height={BRAND_LOGO_HEIGHT} tintColor="#FFFFFF" />
      </View>
      <Image source={HERO} style={styles.photo} contentFit="cover" contentPosition="center" />
      <View style={styles.copy}>
        <Text style={styles.slogan}>{SLOGAN}</Text>
        <Text style={styles.lede}>Dealerships browse buyers. You wait for the right fit.</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    width: "100%",
    backgroundColor: "#08498B",
    overflow: "hidden",
  },
  logoRow: {
    alignItems: "flex-start",
    paddingHorizontal: TAB_HEADER_PAD_X,
    paddingBottom: 8,
  },
  photo: {
    width: "125%",
    height: 188,
    marginLeft: "-12.5%",
  },
  copy: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 24,
  },
  slogan: {
    fontFamily: fonts.display,
    fontSize: 26,
    lineHeight: 30,
    letterSpacing: -0.7,
    color: "#FFFFFF",
  },
  lede: {
    marginTop: 6,
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    color: "rgba(255,255,255,0.86)",
  },
});
