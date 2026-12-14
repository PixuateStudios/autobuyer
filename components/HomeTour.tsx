import { TAB_BAR_HEIGHT } from "@/components/AppTabBar";
import { colors, fonts } from "@/constants/theme";
import { clearHomeTour, homeTourSnapshot, nudgeSummaryIntoView, subscribeHomeTour, type TourRect } from "@/lib/homeTour";
import * as Haptics from "expo-haptics";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSequence, withTiming } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

const STEPS = [
  {
    id: "location",
    title: "Location",
    body: "Where you want to buy. Dealers nearby use this to find you.",
    radius: 14,
  },
  {
    id: "interest",
    title: "Vehicle interest",
    body: "The vehicles you want. Dealers match their offers to this.",
    radius: 14,
  },
  {
    id: "bio",
    title: "Bio",
    body: "A short note about you, so a dealer can tell if you’re a fit.",
    radius: 14,
  },
  {
    id: "profile",
    title: "Profile",
    body: "A full page to change every part of your profile, including finance and location settings you already chose.",
    radius: 20,
  },
  {
    id: "messages",
    title: "Inbox",
    body: "When a salesperson replies, the conversation shows up here.",
    radius: 20,
  },
  {
    id: "live",
    title: "You’re live",
    body: "",
    radius: 0,
  },
] as const;

function useHomeTour() {
  return useSyncExternalStore(subscribeHomeTour, homeTourSnapshot, homeTourSnapshot);
}

function Burst() {
  return (
    <View style={styles.burst} pointerEvents="none">
      <Ring delay={0} />
      <Ring delay={140} />
      <Ring delay={280} />
    </View>
  );
}

function Ring({ delay }: { delay: number }) {
  const travel = useSharedValue(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      travel.value = withTiming(1, { duration: 980, easing: Easing.out(Easing.cubic) });
    }, delay);
    return () => clearTimeout(timer);
  }, [delay, travel]);

  const style = useAnimatedStyle(() => ({
    opacity: 0.7 * (1 - travel.value),
    transform: [{ scale: 0.3 + travel.value * 1.85 }],
  }));

  return <Animated.View style={[styles.ring, style]} />;
}

function roundedRect(x: number, y: number, width: number, height: number, radius: number) {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  return [
    `M ${x + r} ${y}`,
    `H ${x + width - r}`,
    `A ${r} ${r} 0 0 1 ${x + width} ${y + r}`,
    `V ${y + height - r}`,
    `A ${r} ${r} 0 0 1 ${x + width - r} ${y + height}`,
    `H ${x + r}`,
    `A ${r} ${r} 0 0 1 ${x} ${y + height - r}`,
    `V ${y + r}`,
    `A ${r} ${r} 0 0 1 ${x + r} ${y}`,
    "Z",
  ].join(" ");
}

function Spotlight({ rect, radius }: { rect: TourRect; radius: number }) {
  const { width: screenW, height: screenH } = useWindowDimensions();
  const pad = 8;
  const x = rect.x - pad;
  const y = rect.y - pad;
  const width = rect.width + pad * 2;
  const height = rect.height + pad * 2;
  const hole = roundedRect(x, y, width, height, radius + pad);
  const dim = `M 0 0 H ${screenW} V ${screenH} H 0 Z ${hole}`;

  return (
    <Svg width={screenW} height={screenH} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Path d={dim} fill="rgba(6, 16, 42, 0.72)" fillRule="evenodd" />
      <Path d={hole} fill="none" stroke="#FFFFFF" strokeWidth={3} />
    </Svg>
  );
}

export function HomeTour() {
  const snap = useHomeTour();
  const { width: screenW, height: screenH } = useWindowDimensions();
  const [step, setStep] = useState(0);
  const pop = useSharedValue(0.45);
  const current = STEPS[step];
  const rect = current.id === "live" ? undefined : snap.rects[current.id];

  useEffect(() => {
    if (!snap.tour || !rect) return;
    if (current.id !== "location" && current.id !== "interest" && current.id !== "bio") return;
    const limit = screenH - TAB_BAR_HEIGHT - 20;
    nudgeSummaryIntoView(rect.y + rect.height - limit, current.id);
  }, [current.id, rect, screenH, snap.tour]);

  useEffect(() => {
    if (!snap.tour) return;
    if (current.id === "live") {
      pop.value = withSequence(
        withTiming(1.08, { duration: 420, easing: Easing.out(Easing.cubic) }),
        withTiming(1, { duration: 180, easing: Easing.out(Easing.cubic) })
      );
      const timers = [
        setTimeout(() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
        }, 0),
        setTimeout(() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
        }, 140),
        setTimeout(() => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
        }, 280),
      ];
      return () => timers.forEach(clearTimeout);
    }
    Haptics.selectionAsync().catch(() => undefined);
  }, [current.id, pop, snap.tour]);

  const titleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pop.value }],
  }));

  if (!snap.tour) return null;
  if (current.id !== "live" && !rect) return null;

  const advance = () => {
    if (step >= STEPS.length - 1) {
      clearHomeTour();
      setStep(0);
      return;
    }
    setStep((value) => value + 1);
  };

  const place = snap.tour.place;
  const liveBody = place ? `Dealers near ${place} can see you. You wait for the right fit.` : "Dealers nearby can see you. You wait for the right fit.";

  const cardWidth = Math.min(320, screenW - 32);
  let cardLeft = 16;
  let cardTop: number | undefined;
  let cardBottom: number | undefined = 36;
  if (rect) {
    const center = rect.x + rect.width / 2;
    cardLeft = Math.max(16, Math.min(center - cardWidth / 2, screenW - 16 - cardWidth));
    const gap = 16;
    const estimated = 156;
    const belowTop = rect.y + rect.height + gap;
    if (belowTop + estimated < screenH - TAB_BAR_HEIGHT - 8) {
      cardTop = belowTop;
      cardBottom = undefined;
    } else {
      cardBottom = screenH - rect.y + gap;
    }
  }

  return (
    <View style={styles.fill} pointerEvents="box-none">
      <Pressable style={[styles.fill, current.id === "live" && styles.liveFill]} onPress={advance}>
        {current.id === "live" ? null : rect ? <Spotlight rect={rect} radius={current.radius} /> : null}
        {current.id === "live" ? (
          <View style={styles.live} pointerEvents="none">
            <Burst />
            <Animated.Text style={[styles.liveTitle, titleStyle]}>You’re live</Animated.Text>
            <Text style={styles.liveBody}>{liveBody}</Text>
            <Text style={styles.liveNext}>Tap to start</Text>
          </View>
        ) : (
          <View pointerEvents="none" style={[styles.card, { width: cardWidth, left: cardLeft, top: cardTop, bottom: cardBottom }]}>
            <Text style={styles.kicker}>
              {step + 1} of {STEPS.length}
            </Text>
            <Text style={styles.cardTitle}>{current.title}</Text>
            <Text style={styles.cardBody}>{current.body}</Text>
            <Text style={styles.next}>Tap to continue</Text>
          </View>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 40,
  },
  card: {
    position: "absolute",
    backgroundColor: colors.surface,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  kicker: {
    fontFamily: fonts.semibold,
    fontSize: 11,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: colors.brand,
  },
  cardTitle: {
    marginTop: 4,
    fontFamily: fonts.displaySemi,
    fontSize: 22,
    lineHeight: 26,
    color: colors.text,
  },
  cardBody: {
    marginTop: 6,
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 21,
    color: colors.textSecondary,
  },
  next: {
    marginTop: 12,
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: colors.textMuted,
  },
  liveFill: {
    backgroundColor: colors.surface,
  },
  live: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    backgroundColor: colors.surface,
  },
  burst: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
  ring: {
    position: "absolute",
    width: 220,
    height: 220,
    borderRadius: 110,
    borderWidth: 3,
    borderColor: colors.brand,
  },
  liveTitle: {
    fontFamily: fonts.display,
    fontSize: 56,
    lineHeight: 60,
    letterSpacing: -1.2,
    color: colors.text,
    textAlign: "center",
  },
  liveBody: {
    marginTop: 14,
    fontFamily: fonts.regular,
    fontSize: 17,
    lineHeight: 24,
    color: colors.textSecondary,
    textAlign: "center",
  },
  liveNext: {
    marginTop: 22,
    fontFamily: fonts.semibold,
    fontSize: 15,
    color: colors.brand,
  },
});
