import { FormScaffold, formStyles } from "@/components/FormScaffold";
import { GuestGate } from "@/components/GuestGate";
import { InfoTip } from "@/components/InfoTip";
import { colors } from "@/constants/theme";
import { BODY_STYLES, CONDITION_OPTIONS, newId, type VehicleInterest } from "@/lib/buyer";
import { useBuyer } from "@/lib/buyerProfile";
import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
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
  const [color, setColor] = useState(existing?.color ?? "");
  const [condition, setCondition] = useState(existing?.condition ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const modelFilled = !!model.trim();

  const onSave = async () => {
    if (!make.trim()) {
      setError("Make is required.");
      return;
    }
    if (!model.trim() && !bodyStyle.trim()) {
      setError("Add a model, or pick a body style if you are not sure.");
      return;
    }
    const interest: VehicleInterest = {
      id: existing?.id ?? newId(),
      make: make.trim(),
      model: model.trim(),
      trim: trim.trim() || undefined,
      yearMin: parseYear(yearMin),
      yearMax: parseYear(yearMax),
      bodyStyle: modelFilled ? undefined : bodyStyle.trim() || undefined,
      color: color.trim() || undefined,
      condition: condition || undefined,
      tags: [],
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
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 }}>
          <Text style={[formStyles.label, { marginTop: 0, marginBottom: 0 }]}>Vehicle</Text>
          <InfoTip
            title="Vehicle interests"
            body="Name the vehicles you want. If you are not sure of the model, leave it blank and use body style, color, and tags in Advanced Filters instead."
          />
        </View>

        <Text style={formStyles.label}>Make</Text>
        <TextInput style={formStyles.input} value={make} onChangeText={setMake} placeholder="BMW" autoCapitalize="words" />

        <Text style={formStyles.label}>Model</Text>
        <TextInput style={formStyles.input} value={model} onChangeText={setModel} placeholder="X5" autoCapitalize="words" />

        <Text style={formStyles.label}>Trim</Text>
        <TextInput style={formStyles.input} value={trim} onChangeText={setTrim} placeholder="xDrive40i, optional" autoCapitalize="words" />

        <Text style={formStyles.label}>New or used</Text>
        <View style={formStyles.chips}>
          {CONDITION_OPTIONS.map((option) => {
            const on = condition === option;
            return (
              <TouchableOpacity
                key={option}
                style={[formStyles.chip, on && formStyles.chipOn]}
                onPress={() => setCondition(on ? "" : option)}
              >
                <Text style={[formStyles.chipText, on && formStyles.chipTextOn]}>{option}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={formStyles.label}>Years</Text>
        <View style={formStyles.row}>
          <TextInput
            style={[formStyles.input, formStyles.flex]}
            value={yearMin}
            onChangeText={setYearMin}
            keyboardType="number-pad"
            placeholder="From"
          />
          <TextInput
            style={[formStyles.input, formStyles.flex]}
            value={yearMax}
            onChangeText={setYearMax}
            keyboardType="number-pad"
            placeholder="To"
          />
        </View>

        <Text style={[formStyles.label, modelFilled && { color: colors.textMuted }]}>Body style</Text>
        <View style={[formStyles.chips, modelFilled && { opacity: 0.4 }]}>
          {BODY_STYLES.map((style) => {
            const on = bodyStyle === style;
            return (
              <TouchableOpacity
                key={style}
                disabled={modelFilled}
                style={[formStyles.chip, on && formStyles.chipOn]}
                onPress={() => setBodyStyle(on ? "" : style)}
              >
                <Text style={[formStyles.chipText, on && formStyles.chipTextOn]}>{style}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
        {modelFilled ? (
          <Text style={formStyles.hint}>
            Not sure what you&apos;re looking for? Leave model blank and put body style, color, and tags instead.
          </Text>
        ) : (
          <Text style={formStyles.hint}>
            Not sure of a model? Pick a body style, color, and tags in Advanced Filters.
          </Text>
        )}

        <Text style={formStyles.label}>Color (optional)</Text>
        <TextInput
          style={formStyles.input}
          value={color}
          onChangeText={setColor}
          placeholder="Any color, white, black…"
        />
        {error ? <Text style={formStyles.error}>{error}</Text> : null}
      </FormScaffold>
    </GuestGate>
  );
}
