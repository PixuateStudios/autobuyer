import React, { useEffect } from "react";
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";

export function AnimatedEntryCard({
  children,
  delay = 200,
}: {
  children: React.ReactNode;
  delay?: number;
}) {
  const transition = useSharedValue(0);

  useEffect(() => {
    transition.value = 0;
    transition.value = withDelay(
      delay,
      withTiming(1, {
        duration: 900,
        easing: Easing.bezier(0.2, 0.9, 0.4, 1),
      })
    );
  }, [delay, transition]);

  const animatedStyle = useAnimatedStyle(() => {
    return {
      transform: [
        { perspective: 1000 },
        { translateY: interpolate(transition.value, [0, 1], [420, 72]) },
        { rotateZ: `${interpolate(transition.value, [0, 1], [-8, 0])}deg` },
        { scale: interpolate(transition.value, [0, 1], [0.94, 1]) },
      ],
    };
  });

  return <Animated.View style={animatedStyle}>{children}</Animated.View>;
}
