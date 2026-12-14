import { formStyles } from "@/components/FormScaffold";
import { LocationSearch } from "@/components/LocationSearch";
import { colors, fonts } from "@/constants/theme";
import { useAuth } from "@/lib/auth";
import { armHomeTour } from "@/lib/homeTour";
import { formatPreference, hasDiscoverableLocation, newId, type BuyerPreference } from "@/lib/buyer";
import { useBuyer } from "@/lib/buyerProfile";
import { placeFields, type ResolvedPlace } from "@/lib/places";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import Animated, { Easing, FadeInDown, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

const LABELS = ["Creating your account", "Saving your login", "Finishing setup", "Account created"];
const FILL = [0.16, 0.44, 0.72, 1];
const TRACK_W = 168;

function digits(value: string) {
  return value.replace(/[^0-9]/g, "");
}

function parseNumber(value: string) {
  const cleaned = digits(value);
  if (!cleaned) return undefined;
  return Number(cleaned);
}

function Spinner() {
  const spin = useSharedValue(0);

  useEffect(() => {
    spin.value = withRepeat(withTiming(1, { duration: 800, easing: Easing.linear }), -1, false);
  }, [spin]);

  const spinStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spin.value * 360}deg` }],
  }));

  return <Animated.View style={[styles.spinner, spinStyle]} />;
}

function LoadTrack({ step }: { step: number }) {
  const fill = useSharedValue(0.04);

  useEffect(() => {
    fill.value = withTiming(FILL[Math.min(step, FILL.length - 1)], {
      duration: 560,
      easing: Easing.out(Easing.cubic),
    });
  }, [fill, step]);

  const fillStyle = useAnimatedStyle(() => ({
    width: TRACK_W * fill.value,
  }));

  return (
    <View style={styles.track}>
      <Animated.View style={[styles.trackFill, fillStyle]} />
    </View>
  );
}

export default function SetupBudgetScreen() {
  const insets = useSafeAreaInsets();
  const { clearBudgetSetup } = useAuth();
  const { profile, saveProfile } = useBuyer();
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [minPayment, setMinPayment] = useState("");
  const [maxPayment, setMaxPayment] = useState("");
  const [income, setIncome] = useState(profile.income);
  const [creditScore, setCreditScore] = useState(profile.creditScore);
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState<"budget" | "location">("budget");
  const [location, setLocation] = useState("");
  const [place, setPlace] = useState<ResolvedPlace | null>(null);
  const [error, setError] = useState("");
  const [step, setStep] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const settle = useSharedValue(0);

  useEffect(() => {
    const timers = [
      setTimeout(() => {
        setStep(1);
        Haptics.selectionAsync().catch(() => undefined);
      }, 820),
      setTimeout(() => {
        setStep(2);
        Haptics.selectionAsync().catch(() => undefined);
      }, 1680),
      setTimeout(() => {
        setStep(3);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      }, 2580),
      setTimeout(() => {
        settle.value = withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) });
        setRevealed(true);
      }, 3040),
    ];
    return () => timers.forEach(clearTimeout);
  }, [settle]);

  const goHome = async () => {
    const area = (place?.city || place?.label || profile.locationCity || profile.location.split(",")[0] || "").trim();
    armHomeTour(area);
    await clearBudgetSetup();
    router.replace("/home");
  };

  const finish = async (save: boolean) => {
    setBusy(true);
    setError("");
    try {
      if (save) {
        const preferences = [...profile.preferences];
        const budgetMin = parseNumber(minPrice);
        const budgetMax = parseNumber(maxPrice);
        if (budgetMin != null || budgetMax != null) {
          const pref: BuyerPreference = {
            id: newId(),
            kind: "budget",
            label: "",
            minPrice: budgetMin,
            maxPrice: budgetMax,
          };
          pref.label = formatPreference(pref);
          preferences.push(pref);
        }
        const payMin = parseNumber(minPayment);
        const payMax = parseNumber(maxPayment);
        if (payMin != null || payMax != null) {
          const pref: BuyerPreference = {
            id: newId(),
            kind: "payment",
            label: "",
            minPayment: payMin,
            maxPayment: payMax,
          };
          pref.label = formatPreference(pref);
          preferences.push(pref);
        }
        await saveProfile({
          income: digits(income),
          creditScore: digits(creditScore),
          preferences,
        });
      }
      if (hasDiscoverableLocation(profile)) {
        await goHome();
        return;
      }
      setPhase("location");
    } finally {
      setBusy(false);
    }
  };

  const finishLocation = async () => {
    if (!place) {
      setError("Pick your city from the list. Dealers need it to find you.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await saveProfile(placeFields(place));
      await goHome();
    } finally {
      setBusy(false);
    }
  };

  const done = step >= 3;

  if (!revealed) {
    return (
      <View style={styles.safe}>
        <View style={styles.wheel} pointerEvents="none">
          <Spinner />
        </View>
        <View style={[styles.bottom, { paddingBottom: insets.bottom + 48 }]}>
          <LoadTrack step={step} />
          <Text style={done ? styles.created : styles.status}>{LABELS[step]}</Text>
        </View>
      </View>
    );
  }

  if (phase === "location") {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
        <ScrollView
          style={styles.flex}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          automaticallyAdjustKeyboardInsets
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 28 }]}
        >
          <Animated.View entering={FadeInDown.duration(480)}>
            <Text style={[styles.created, styles.formTitle]}>One last thing</Text>
            <Text style={styles.lede}>Where should dealers look for you?</Text>
            <Text style={styles.sub}>Your area is required. Nearby dealerships can’t see a profile with no place.</Text>
            <Text style={formStyles.label}>Location</Text>
            <LocationSearch
              value={location}
              onChangeText={(next) => {
                setLocation(next);
                setPlace(null);
                setError("");
              }}
              onResolved={setPlace}
              placeholder="City or neighbourhood"
            />
            {error ? <Text style={formStyles.error}>{error}</Text> : null}
            <TouchableOpacity
              style={[formStyles.primaryBtn, styles.save, (!place || busy) && styles.saveOff]}
              onPress={() => void finishLocation()}
              disabled={busy || !place}
            >
              {busy ? <ActivityIndicator color={colors.onBrand} /> : <Text style={formStyles.primaryLabel}>Save and continue</Text>}
            </TouchableOpacity>
          </Animated.View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <ScrollView
        style={styles.flex}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 28 }]}
      >
        <Animated.View entering={FadeInDown.duration(480)}>
          <Text style={[styles.created, styles.formTitle]}>Account created</Text>
          <Text style={styles.lede}>Would you like to add budget and income? It gives dealers a better sense of what you can do.</Text>
          <Text style={styles.sub}>Optional — skip if you would rather fill this in later.</Text>

          <Text style={formStyles.label}>Price range</Text>
          <View style={formStyles.row}>
            <TextInput
              style={[formStyles.input, formStyles.flex]}
              value={minPrice}
              onChangeText={setMinPrice}
              keyboardType="number-pad"
              placeholder="Min $"
            />
            <TextInput
              style={[formStyles.input, formStyles.flex]}
              value={maxPrice}
              onChangeText={setMaxPrice}
              keyboardType="number-pad"
              placeholder="Max $"
            />
          </View>

          <Text style={formStyles.label}>Monthly payment</Text>
          <View style={formStyles.row}>
            <TextInput
              style={[formStyles.input, formStyles.flex]}
              value={minPayment}
              onChangeText={setMinPayment}
              keyboardType="number-pad"
              placeholder="Min $/mo"
            />
            <TextInput
              style={[formStyles.input, formStyles.flex]}
              value={maxPayment}
              onChangeText={setMaxPayment}
              keyboardType="number-pad"
              placeholder="Max $/mo"
            />
          </View>

          <Text style={formStyles.label}>Income</Text>
          <TextInput
            style={formStyles.input}
            value={income}
            onChangeText={setIncome}
            keyboardType="number-pad"
            placeholder="Annual household income"
          />

          <Text style={formStyles.label}>Credit score</Text>
          <TextInput
            style={formStyles.input}
            value={creditScore}
            onChangeText={setCreditScore}
            keyboardType="number-pad"
            placeholder="e.g. 720"
          />

          <TouchableOpacity style={[formStyles.primaryBtn, styles.save]} onPress={() => finish(true)} disabled={busy}>
            {busy ? <ActivityIndicator color={colors.onBrand} /> : <Text style={formStyles.primaryLabel}>Save and continue</Text>}
          </TouchableOpacity>
          <TouchableOpacity style={styles.skipBtn} onPress={() => finish(false)} disabled={busy}>
            <Text style={styles.skip}>Skip for now</Text>
          </TouchableOpacity>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: 24,
    flexGrow: 1,
  },
  wheel: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
  spinner: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2.5,
    borderColor: "rgba(11,18,32,0.16)",
    borderTopColor: colors.text,
  },
  bottom: {
    marginTop: "auto",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  track: {
    width: TRACK_W,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.washStrong,
    overflow: "hidden",
  },
  trackFill: {
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.brand,
  },
  status: {
    marginTop: 18,
    fontFamily: fonts.semibold,
    fontSize: 16,
    lineHeight: 22,
    color: colors.textSecondary,
    textAlign: "center",
  },
  created: {
    marginTop: 18,
    fontFamily: fonts.displaySemi,
    fontSize: 26,
    lineHeight: 32,
    color: colors.text,
    textAlign: "center",
  },
  formTitle: {
    textAlign: "left",
    marginTop: 12,
  },
  lede: {
    marginTop: 28,
    fontFamily: fonts.displaySemi,
    fontSize: 22,
    lineHeight: 28,
    color: colors.text,
  },
  sub: {
    marginTop: 8,
    marginBottom: 8,
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: colors.textSecondary,
  },
  save: {
    marginTop: 28,
  },
  saveOff: {
    opacity: 0.45,
  },
  skipBtn: {
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  skip: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    color: colors.textMuted,
    textAlign: "center",
  },
});
