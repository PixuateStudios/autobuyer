import {
  CarloopIntro,
  HEADER_LOGO_HEIGHT,
  HEADER_LOGO_WIDTH,
  useOnboardingLogoDest,
} from "@/components/CarloopIntro";
import { BrandLogo } from "@/components/ScreenHeader";
import { colors } from "@/constants/theme";
import { useCallback, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { Page_2, Page_3, Page_4 } from "@/components/onboarding/pages";
import { onboardingStyles } from "@/components/onboarding/styles";

export default function Onboarding() {
  const dest = useOnboardingLogoDest();
  const [currentPage, setCurrentPage] = useState(2);
  const [introDone, setIntroDone] = useState(false);
  const slide = useSharedValue(0);

  const pages = {
    2: <Page_2 setCurrentPage={setCurrentPage} />,
    3: <Page_3 setCurrentPage={setCurrentPage} />,
    4: <Page_4 setCurrentPage={setCurrentPage} />,
  };

  const onParked = useCallback(() => setIntroDone(true), []);

  useEffect(() => {
    if (!introDone) return;
    slide.value = withTiming(1, { duration: 720, easing: Easing.out(Easing.cubic) });
  }, [introDone, slide]);

  const slideStyle = useAnimatedStyle(() => ({
    opacity: interpolate(slide.value, [0, 1], [0, 1]),
    transform: [{ translateY: interpolate(slide.value, [0, 1], [56, 0]) }],
  }));

  return (
    <View style={styles.root}>
      <SafeAreaView style={onboardingStyles.onboardingPage}>
        <View style={styles.logoSlot}>
          {introDone ? <BrandLogo height={HEADER_LOGO_HEIGHT} /> : null}
        </View>

        {introDone ? (
          <Animated.View style={[styles.slides, slideStyle]}>{pages[currentPage]}</Animated.View>
        ) : (
          <View style={styles.slides} />
        )}
      </SafeAreaView>

      {introDone ? null : <CarloopIntro dest={dest} onParked={onParked} />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  logoSlot: {
    width: HEADER_LOGO_WIDTH,
    height: HEADER_LOGO_HEIGHT,
    marginBottom: 30,
    alignSelf: "center",
  },
  slides: {
    flex: 1,
    width: "100%",
  },
});
