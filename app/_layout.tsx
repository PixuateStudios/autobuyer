//Imports
import { IncomingCallOverlay } from "@/components/IncomingCallOverlay";
import { AuthProvider } from "@/lib/auth";
import { BuyerProvider } from "@/lib/buyerProfile";
import { CallProvider } from "@/lib/calling";
import "@/lib/callBackground";
import { ChatProvider } from "@/lib/chat";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { colors } from "@/constants/theme";
import { Image } from "expo-image";
import { useFonts } from "expo-font";
import { useCallback, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

const BOOT_LOGO = require("../assets/icons/company/carloop.png");

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  
  //Load Fonts 
  const [loaded] = useFonts({
    "Funnel_ExtraBold": require("../assets/fonts/FunnelDisplay-ExtraBold.ttf"),
    "Funnel_SemiBold": require("../assets/fonts/FunnelDisplay-SemiBold.ttf"),
    "800": require("../assets/fonts/Inter_800.ttf"),
    "700": require("../assets/fonts/Inter_700.ttf"),
    "600": require("../assets/fonts/Inter_600.ttf"),
    "400": require("../assets/fonts/Inter_400.ttf"),
  })
  const [booting, setBooting] = useState(true);
  const cover = useSharedValue(1);

  const hideNativeSplash = useCallback(() => {
    SplashScreen.hideAsync().catch(() => undefined);
  }, []);
  const finishBoot = useCallback(() => setBooting(false), []);

  useEffect(() => {
    if (!loaded) return;
    cover.value = withTiming(0, { duration: 480, easing: Easing.out(Easing.cubic) }, (finished) => {
      if (finished) runOnJS(finishBoot)();
    });
  }, [cover, finishBoot, loaded]);

  const coverStyle = useAnimatedStyle(() => ({ opacity: cover.value }));

  return (
    <View style={styles.bootRoot}>
    {loaded ? (
    <AuthProvider>
      <BuyerProvider>
        <ChatProvider>
          <CallProvider>
            <View style={{ flex: 1 }}>
            <Stack
              screenOptions={{
                headerShown: false,
              }}
            >
              <Stack.Screen
                name="(auth)"
                options={{ headerShown: false, animation: "fade" }}
              />
              <Stack.Screen
                name="(onboarding)"
                options={{ headerShown: false, animation: "fade" }}
              />
              <Stack.Screen
                name="(tabs)"
                options={{ headerShown: false, animation: "fade" }}
              />
              <Stack.Screen
                name="profile-edit"
                options={{ headerShown: false, animation: "slide_from_bottom", presentation: "modal" }}
              />
              <Stack.Screen
                name="preference-edit"
                options={{ headerShown: false, animation: "slide_from_bottom", presentation: "modal" }}
              />
              <Stack.Screen
                name="interest-edit"
                options={{ headerShown: false, animation: "slide_from_bottom", presentation: "modal" }}
              />
              <Stack.Screen
                name="setup-budget"
                options={{ headerShown: false, animation: "fade" }}
              />
              <Stack.Screen name="chat-new" options={{ headerShown: false, animation: "slide_from_bottom", presentation: "modal" }} />
              <Stack.Screen name="chat/[id]" options={{ headerShown: false }} />
              <Stack.Screen name="call/[id]" options={{ headerShown: false, animation: "fade", gestureEnabled: false }} />
            </Stack>
            <IncomingCallOverlay />
            </View>
          </CallProvider>
        </ChatProvider>
      </BuyerProvider>
    </AuthProvider>
    ) : null}
    {booting ? (
      <Animated.View
        pointerEvents="none"
        onLayout={hideNativeSplash}
        style={[StyleSheet.absoluteFill, styles.boot, coverStyle]}
      >
        <Image source={BOOT_LOGO} style={styles.bootLogo} contentFit="contain" />
      </Animated.View>
    ) : null}
    </View>
  );
}


const styles = StyleSheet.create({
  bootRoot: {
    flex: 1,
    backgroundColor: colors.background,
  },
  boot: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
  },
  bootLogo: {
    width: 196,
    height: 48,
  },
});

export const globalStyles = StyleSheet.create({
  h1: {
    fontSize: 30,
    color: "black",
    fontFamily: "700",
  },

  h2: {
    fontSize: 24,
    color: "black",
    fontFamily: "700",
  },

  h3: {
    fontSize: 18,
    color: "black",
    fontFamily: "600",
  },

  h4: {
    fontSize: 16,
    color: "black",
    fontFamily: "400",
  },

  h5: {
    fontSize: 13,
    color: "black",
    fontFamily: "400",
  },

  h6: {
    fontSize: 12,
    color: "black",
    fontFamily: "400",
  },
  
  funnelExtraBold: {
    fontSize: 20, 
    color:"black",
    fontFamily: "Funnel_ExtraBold"
  },
  
  funnelSemiBold: {
    fontSize: 20, 
    color:"black",
    fontFamily: "Funnel_SemiBold"
  }

});
