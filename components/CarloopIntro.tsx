import { CARLOOP_VIEWBOX } from "@/lib/carloopLetters";
import { Image } from "expo-image";
import { useEffect, type ReactNode } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export const HEADER_LOGO_HEIGHT = 28;
export const HEADER_LOGO_WIDTH = HEADER_LOGO_HEIGHT * (CARLOOP_VIEWBOX.w / CARLOOP_VIEWBOX.h);

const LETTERS = [
  require("@/assets/icons/company/letters/C.svg"),
  require("@/assets/icons/company/letters/A.svg"),
  require("@/assets/icons/company/letters/R.svg"),
  require("@/assets/icons/company/letters/L.svg"),
  require("@/assets/icons/company/letters/OO.svg"),
  require("@/assets/icons/company/letters/P.svg"),
] as const;

const LETTER_STAGGER = 90;
const POP_HOLD = 420;
const PARK_DURATION = 620;

export type LogoDest = { x: number; y: number; w: number; h: number };

export function useOnboardingLogoDest(): LogoDest {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  return {
    x: (width - HEADER_LOGO_WIDTH) / 2,
    y: insets.top + 20,
    w: HEADER_LOGO_WIDTH,
    h: HEADER_LOGO_HEIGHT,
  };
}

function Letter({ delay, children }: { delay: number; children: ReactNode }) {
  const pop = useSharedValue(0);

  useEffect(() => {
    pop.value = withDelay(
      delay,
      withSpring(1, { damping: 13, stiffness: 170, mass: 0.65 })
    );
  }, [delay, pop]);

  const style = useAnimatedStyle(() => ({
    opacity: interpolate(pop.value, [0, 1], [0, 1], Extrapolation.CLAMP),
    transform: [
      { translateY: interpolate(pop.value, [0, 1], [28, 0], Extrapolation.CLAMP) },
      { scale: interpolate(pop.value, [0, 1], [0.62, 1], Extrapolation.CLAMP) },
    ],
  }));

  return <Animated.View style={[StyleSheet.absoluteFill, style]}>{children}</Animated.View>;
}

export function CarloopIntro({
  dest,
  onParked,
}: {
  dest: LogoDest;
  onParked: () => void;
}) {
  const { width: screenW, height: screenH } = useWindowDimensions();
  const parked = useSharedValue(0);
  const centerW = Math.min(screenW * 0.78, 340);
  const centerH = centerW * (CARLOOP_VIEWBOX.h / CARLOOP_VIEWBOX.w);
  const startX = (screenW - centerW) / 2;
  const startY = (screenH - centerH) / 2;

  useEffect(() => {
    const parkAt = 80 + LETTER_STAGGER * (LETTERS.length - 1) + POP_HOLD;
    parked.value = withDelay(
      parkAt,
      withTiming(1, { duration: PARK_DURATION, easing: Easing.inOut(Easing.cubic) }, (finished) => {
        if (finished) runOnJS(onParked)();
      })
    );
  }, [onParked, parked]);

  const moveStyle = useAnimatedStyle(() => ({
    left: interpolate(parked.value, [0, 1], [startX, dest.x]),
    top: interpolate(parked.value, [0, 1], [startY, dest.y]),
    width: interpolate(parked.value, [0, 1], [centerW, dest.w]),
    height: interpolate(parked.value, [0, 1], [centerH, dest.h]),
  }));

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View style={[{ position: "absolute" }, moveStyle]}>
        {LETTERS.map((source, index) => (
          <Letter key={index} delay={80 + index * LETTER_STAGGER}>
            <Image source={source} style={StyleSheet.absoluteFill} contentFit="contain" />
          </Letter>
        ))}
      </Animated.View>
    </View>
  );
}
