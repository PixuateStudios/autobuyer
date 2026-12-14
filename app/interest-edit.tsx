import { FormScaffold, formStyles } from "@/components/FormScaffold";
import { GuestGate } from "@/components/GuestGate";
import { InterestMoreSheet, type InterestExtras } from "@/components/InterestMoreSheet";
import { colors, fonts } from "@/constants/theme";
import { BODY_STYLES, CONDITION_OPTIONS, VEHICLE_STATUS_OPTIONS, newId, type VehicleInterest } from "@/lib/buyer";
import { useBuyer } from "@/lib/buyerProfile";
import { canonicalName, modelsForMake, suggestMakes, suggestModels, VEHICLE_MAKES } from "@/lib/vehicleCatalog";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

function parseYear(value: string) {
  const cleaned = value.replace(/[^0-9]/g, "");
  if (!cleaned) return undefined;
  return Number(cleaned);
}

function SuggestField({
  value,
  onChangeText,
  onPick,
  placeholder,
  suggestions,
  scrollRef,
  onOpenChange,
}: {
  value: string;
  onChangeText: (value: string) => void;
  onPick: (value: string) => void;
  placeholder: string;
  suggestions: string[];
  scrollRef: RefObject<ScrollView | null>;
  onOpenChange: (open: boolean) => void;
}) {
  const wrapRef = useRef<View>(null);
  const holdingList = useRef(false);
  const [open, setOpen] = useState(false);
  const shown = open ? suggestions.filter((item) => item.toLowerCase() !== value.trim().toLowerCase()) : [];
  const visible = shown.length > 0;

  useEffect(() => {
    onOpenChange(visible);
  }, [onOpenChange, visible]);

  const bringIntoView = () => {
    const wrap = wrapRef.current;
    const scroll = scrollRef.current;
    const inner = scroll?.getInnerViewRef?.() ?? null;
    if (!wrap || !inner || !scroll) return;
    try {
      wrap.measureLayout(
        inner,
        (_x, y) => scroll.scrollTo({ y: Math.max(0, y - 8), animated: true }),
        () => undefined
      );
    } catch {
      // The scroll target is not ready yet.
    }
  };

  return (
    <View ref={wrapRef}>
      <TextInput
        style={styles.field}
        value={value}
        onChangeText={(next) => {
          onChangeText(next);
          setOpen(true);
          setTimeout(bringIntoView, 60);
        }}
        onFocus={() => {
          setOpen(true);
          setTimeout(bringIntoView, 160);
        }}
        onBlur={() => {
          setTimeout(() => {
            if (!holdingList.current) setOpen(false);
          }, 120);
        }}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        autoCapitalize="words"
        autoCorrect={false}
        blurOnSubmit={false}
      />
      {shown.length ? (
        <ScrollView
          style={styles.suggest}
          keyboardShouldPersistTaps="always"
          nestedScrollEnabled
          showsVerticalScrollIndicator
          onTouchStart={() => {
            holdingList.current = true;
          }}
          onTouchEnd={() => {
            setTimeout(() => {
              holdingList.current = false;
            }, 250);
          }}
          onTouchCancel={() => {
            holdingList.current = false;
          }}
        >
          {shown.map((item) => (
            <TouchableOpacity
              key={item}
              style={styles.suggestRow}
              onPress={() => {
                onPick(item);
                setOpen(false);
              }}
            >
              <Text style={styles.suggestText}>{item}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
}

export default function InterestEditScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { profile, upsertInterest, removeInterest } = useBuyer();
  const existing = useMemo(
    () => profile.interests.find((item) => item.id === id),
    [id, profile.interests]
  );

  const [make, setMake] = useState(existing?.make ?? "");
  const [model, setModel] = useState(existing?.model ?? "");
  const [trim, setTrim] = useState(existing?.trim ?? "");
  const [yearMin, setYearMin] = useState(existing?.yearMin != null ? String(existing.yearMin) : "");
  const [yearMax, setYearMax] = useState(existing?.yearMax != null ? String(existing.yearMax) : "");
  const [bodyStyle, setBodyStyle] = useState(existing?.bodyStyle ?? "");
  const [maxKm, setMaxKm] = useState(existing?.maxKm != null ? String(existing.maxKm) : "");
  const [extras, setExtras] = useState<InterestExtras>({
    fuel: existing?.fuel ?? "",
    transmission: existing?.transmission ?? "",
    drivetrain: existing?.drivetrain ?? "",
    engine: existing?.engine ?? "",
    seats: existing?.seats ?? "",
    color: existing?.color ?? "",
  });
  const [moreOpen, setMoreOpen] = useState(false);
  const [condition, setCondition] = useState(existing?.condition ?? "");
  const [vehicleStatus, setVehicleStatus] = useState(existing?.vehicleStatus ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [makeOpen, setMakeOpen] = useState(false);
  const [modelOpen, setModelOpen] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  const filledExtras = Object.values(extras).map((value) => value.trim()).filter(Boolean);

  const onSave = async () => {
    if (!bodyStyle.trim()) {
      Alert.alert("Missing details", "You're missing the minimum: a body style.");
      return;
    }
    const interest: VehicleInterest = {
      id: existing?.id ?? newId(),
      make: canonicalName(VEHICLE_MAKES, make).trim(),
      model: canonicalName(modelsForMake(canonicalName(VEHICLE_MAKES, make)), model).trim(),
      trim: trim.trim() || undefined,
      yearMin: parseYear(yearMin),
      yearMax: parseYear(yearMax),
      bodyStyle: bodyStyle.trim(),
      color: extras.color.trim() || undefined,
      condition: condition || undefined,
      vehicleStatus: vehicleStatus || undefined,
      maxKm: parseYear(maxKm),
      fuel: extras.fuel.trim() || undefined,
      transmission: extras.transmission.trim() || undefined,
      drivetrain: extras.drivetrain.trim() || undefined,
      engine: extras.engine.trim() || undefined,
      seats: extras.seats.trim() || undefined,
      tags: existing?.tags ?? [],
    };
    setBusy(true);
    setError("");
    try {
      await upsertInterest(interest);
      router.back();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save this interest.");
    } finally {
      setBusy(false);
    }
  };

  const onDelete = () => {
    if (!existing) return;
    Alert.alert("Remove interest", "Dealers will no longer see this vehicle.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          await removeInterest(existing.id);
          router.back();
        },
      },
    ]);
  };

  return (
    <GuestGate>
      <FormScaffold
        title={existing ? "Edit interest" : "Vehicle interest"}
        onClose={() => router.back()}
        scrollRef={scrollRef}
        scrollEnabled={!makeOpen && !modelOpen}
        footer={
          <View>
            <TouchableOpacity style={formStyles.primaryBtn} onPress={onSave} disabled={busy}>
              {busy ? <ActivityIndicator color={colors.onBrand} /> : <Text style={formStyles.primaryLabel}>Save</Text>}
            </TouchableOpacity>
            {existing ? (
              <TouchableOpacity style={formStyles.dangerBtn} onPress={onDelete}>
                <Text style={formStyles.dangerLabel}>Remove</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        }
      >
        <View style={styles.card}>
          <Text style={styles.cardLabel}>Body style</Text>
          <View style={styles.pills}>
            {BODY_STYLES.map((style) => {
              const on = bodyStyle === style;
              return (
                <TouchableOpacity key={style} style={[styles.pill, on && styles.pillOn]} onPress={() => setBodyStyle(on ? "" : style)}>
                  <Text style={[styles.pillText, on && styles.pillTextOn]}>{style}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <Text style={styles.note}>One body style is required.</Text>
        </View>

        <View style={[styles.card, styles.cardLift]}>
          <Text style={styles.cardLabel}>Make</Text>
          <SuggestField
            value={make}
            onChangeText={setMake}
            onPick={(next) => setMake(canonicalName(VEHICLE_MAKES, next))}
            placeholder="Any make"
            suggestions={suggestMakes(make)}
            scrollRef={scrollRef}
            onOpenChange={setMakeOpen}
          />
          <Text style={styles.cardLabel}>Model</Text>
          <SuggestField
            value={model}
            onChangeText={setModel}
            onPick={(next) => setModel(canonicalName(modelsForMake(make), next))}
            placeholder="Any model"
            suggestions={suggestModels(make, model)}
            scrollRef={scrollRef}
            onOpenChange={setModelOpen}
          />
          <Text style={styles.note}>Choose from the list, or type one that isn’t there.</Text>
          <Text style={styles.cardLabel}>Trim</Text>
          <TextInput
            style={styles.field}
            value={trim}
            onChangeText={setTrim}
            placeholder="Optional"
            placeholderTextColor={colors.textMuted}
            autoCapitalize="words"
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardLabel}>Years</Text>
          <View style={styles.split}>
            <TextInput
              style={[styles.field, formStyles.flex]}
              value={yearMin}
              onChangeText={setYearMin}
              keyboardType="number-pad"
              placeholder="From"
              placeholderTextColor={colors.textMuted}
            />
            <TextInput
              style={[styles.field, formStyles.flex]}
              value={yearMax}
              onChangeText={setYearMax}
              keyboardType="number-pad"
              placeholder="To"
              placeholderTextColor={colors.textMuted}
            />
          </View>
          <Text style={styles.cardLabel}>Max kilometres</Text>
          <TextInput
            style={styles.field}
            value={maxKm}
            onChangeText={setMaxKm}
            keyboardType="number-pad"
            placeholder="Optional"
            placeholderTextColor={colors.textMuted}
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardLabel}>Status</Text>
          <View style={styles.pills}>
            {VEHICLE_STATUS_OPTIONS.map((option) => {
              const on = vehicleStatus === option;
              return (
                <TouchableOpacity key={option} style={[styles.pill, on && styles.pillOn]} onPress={() => setVehicleStatus(on ? "" : option)}>
                  <Text style={[styles.pillText, on && styles.pillTextOn]}>{option}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <Text style={styles.cardLabel}>New or used</Text>
          <View style={styles.pills}>
            {CONDITION_OPTIONS.map((option) => {
              const on = condition === option;
              return (
                <TouchableOpacity key={option} style={[styles.pill, on && styles.pillOn]} onPress={() => setCondition(on ? "" : option)}>
                  <Text style={[styles.pillText, on && styles.pillTextOn]}>{option}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <TouchableOpacity style={styles.more} onPress={() => setMoreOpen(true)} activeOpacity={0.8}>
          <View style={styles.moreCopy}>
            <Text style={styles.moreTitle}>More details</Text>
            <Text style={styles.moreSub} numberOfLines={1}>
              {filledExtras.length ? filledExtras.join(" · ") : "Fuel, drivetrain, seats, colour"}
            </Text>
          </View>
          {filledExtras.length ? (
            <View style={styles.moreCount}>
              <Text style={styles.moreCountText}>{filledExtras.length}</Text>
            </View>
          ) : null}
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </TouchableOpacity>

        {error ? <Text style={formStyles.error}>{error}</Text> : null}
        <InterestMoreSheet
          open={moreOpen}
          extras={extras}
          onChange={setExtras}
          onClose={() => setMoreOpen(false)}
        />
      </FormScaffold>
    </GuestGate>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: 14,
    marginBottom: 12,
    gap: 10,
  },
  cardLift: {
    zIndex: 2,
  },
  cardLabel: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    letterSpacing: 0.5,
    textTransform: "uppercase",
    color: colors.textMuted,
  },
  note: {
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 18,
    color: colors.textMuted,
  },
  field: {
    height: 48,
    borderRadius: 12,
    backgroundColor: colors.background,
    paddingHorizontal: 14,
    fontFamily: fonts.regular,
    fontSize: 16,
    color: colors.text,
  },
  split: {
    flexDirection: "row",
    gap: 10,
  },
  pills: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  pill: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: colors.background,
  },
  pillOn: {
    backgroundColor: colors.brand,
  },
  pillText: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: colors.text,
  },
  pillTextOn: {
    color: colors.onBrand,
  },
  suggest: {
    maxHeight: 180,
    marginTop: 8,
    borderRadius: 12,
    backgroundColor: colors.background,
  },
  suggestRow: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  suggestText: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    color: colors.text,
  },
  more: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: colors.surface,
    marginBottom: 8,
  },
  moreCopy: {
    flex: 1,
  },
  moreTitle: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    color: colors.text,
  },
  moreSub: {
    marginTop: 2,
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.textMuted,
  },
  moreCount: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: 11,
    backgroundColor: colors.brand,
    alignItems: "center",
    justifyContent: "center",
  },
  moreCountText: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    color: colors.onBrand,
  },
});
