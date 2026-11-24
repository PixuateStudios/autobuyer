import { FormScaffold, formStyles } from "@/components/FormScaffold";
import { GuestGate } from "@/components/GuestGate";
import { LocationSearch } from "@/components/LocationSearch";
import { colors, fonts } from "@/constants/theme";
import { promptProfilePhoto } from "@/lib/avatar";
import {
  DEFAULT_CONNECTION_LIMIT,
  displayProfileName,
  hasDiscoverableLocation,
  PAYMENT_OPTIONS,
  PREAPPROVED_OPTIONS,
} from "@/lib/buyer";
import { useBuyer } from "@/lib/buyerProfile";
import { emptyPlaceFields, geocodeQuery, placeFields, type ResolvedPlace } from "@/lib/places";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

function ChipRow({
  options,
  value,
  onChange,
}: {
  options: string[];
  value: string;
  onChange: (next: string) => void;
}) {
  return (
    <View style={formStyles.chips}>
      {options.map((option) => {
        const on = value === option;
        return (
          <TouchableOpacity
            key={option}
            style={[formStyles.chip, on && formStyles.chipOn]}
            onPress={() => onChange(on ? "" : option)}
          >
            <Text style={[formStyles.chipText, on && formStyles.chipTextOn]}>{option}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export default function ProfileEditScreen() {
  const { profile, saveProfile, setPhoto, removePhoto } = useBuyer();
  const [firstName, setFirstName] = useState(profile.firstName || displayProfileName(profile).split(" ")[0] || "");
  const [lastName, setLastName] = useState(profile.lastName);
  const [location, setLocation] = useState(profile.location);
  const [place, setPlace] = useState<ResolvedPlace | null>(
    hasDiscoverableLocation(profile)
      ? {
          label: profile.location,
          placeId: profile.placeId,
          lat: profile.lat as number,
          lng: profile.lng as number,
          geohash: profile.geohash,
          geohashPrefixes: profile.geohashPrefixes,
          city: profile.locationCity,
          region: profile.locationRegion,
          country: profile.locationCountry,
          postal: profile.locationPostal,
        }
      : null
  );
  const [bio, setBio] = useState(profile.bio);
  const [payment, setPayment] = useState(profile.payment);
  const [currentVehicle, setCurrentVehicle] = useState(profile.currentVehicle);
  const [preapproved, setPreapproved] = useState(profile.preapproved);
  const [income, setIncome] = useState(profile.income);
  const [creditScore, setCreditScore] = useState(profile.creditScore);
  const [unlimited, setUnlimited] = useState(profile.connectionLimit == null || profile.connectionLimit < 0);
  const [limitText, setLimitText] = useState(
    profile.connectionLimit != null && profile.connectionLimit >= 0
      ? String(profile.connectionLimit)
      : String(DEFAULT_CONNECTION_LIMIT)
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const onSave = async () => {
    if (!firstName.trim() || !lastName.trim()) {
      setError("Add your first and last name so dealers know who you are.");
      return;
    }
    const parsedLimit = Number(limitText.replace(/[^0-9]/g, ""));
    if (!unlimited && (!Number.isFinite(parsedLimit) || parsedLimit < 1)) {
      setError("Connection limit must be at least 1, or turn on no limit.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const query = location.trim();
      let geo = emptyPlaceFields();
      if (query) {
        if (place) {
          geo = placeFields(place);
        } else if (hasDiscoverableLocation(profile) && query === profile.location.trim()) {
          geo = placeFields({
            label: profile.location,
            placeId: profile.placeId,
            lat: profile.lat as number,
            lng: profile.lng as number,
            geohash: profile.geohash,
            geohashPrefixes: profile.geohashPrefixes,
            city: profile.locationCity,
            region: profile.locationRegion,
            country: profile.locationCountry,
            postal: profile.locationPostal,
          });
        } else {
          const resolved = await geocodeQuery(query);
          if (!resolved) {
            setError("Pick a place from the list so dealers can find you by area.");
            setBusy(false);
            return;
          }
          geo = placeFields(resolved);
        }
      }
      const name = `${firstName.trim()} ${lastName.trim()}`;
      await saveProfile({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        name,
        bio: bio.trim(),
        payment,
        currentVehicle: currentVehicle.trim(),
        preapproved,
        income: income.trim(),
        creditScore: creditScore.trim(),
        connectionLimit: unlimited ? null : parsedLimit,
        ...geo,
      });
      router.back();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save profile.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <GuestGate>
      <FormScaffold
        title="Edit profile"
        onClose={() => router.back()}
        footer={
          <TouchableOpacity style={formStyles.primaryBtn} onPress={onSave} disabled={busy}>
            {busy ? <ActivityIndicator color={colors.onBrand} /> : <Text style={formStyles.primaryLabel}>Save</Text>}
          </TouchableOpacity>
        }
      >
        <Text style={formStyles.label}>About</Text>
        <TextInput
          style={[formStyles.input, formStyles.textarea]}
          value={bio}
          onChangeText={setBio}
          placeholder="Who you are as a buyer — commute, family, and what a good deal looks like."
          multiline
          scrollEnabled={false}
        />

        <Text style={formStyles.label}>Photo</Text>
        <TouchableOpacity
          style={styles.photoRow}
          activeOpacity={0.8}
          onPress={() =>
            promptProfilePhoto({
              hasPhoto: !!profile.photoUrl,
              onPicked: async (uri) => {
                setBusy(true);
                try {
                  await setPhoto(uri);
                } catch (err) {
                  setError(err instanceof Error ? err.message : "Could not upload photo.");
                } finally {
                  setBusy(false);
                }
              },
              onRemoved: () => removePhoto(),
            })
          }
        >
          <View style={styles.photo}>
            {profile.photoUrl ? (
              <Image source={{ uri: profile.photoUrl }} style={styles.photoImage} contentFit="cover" />
            ) : (
              <Ionicons name="person" size={28} color={colors.brand} />
            )}
          </View>
          <Text style={styles.photoLabel}>{profile.photoUrl ? "Change photo" : "Add a photo"}</Text>
        </TouchableOpacity>

        <Text style={formStyles.label}>First name</Text>
        <TextInput style={formStyles.input} value={firstName} onChangeText={setFirstName} placeholder="First" autoCapitalize="words" />
        <Text style={formStyles.label}>Last name</Text>
        <TextInput style={formStyles.input} value={lastName} onChangeText={setLastName} placeholder="Last" autoCapitalize="words" />

        <Text style={formStyles.label}>Location</Text>
        <LocationSearch
          value={location}
          onChangeText={setLocation}
          onResolved={setPlace}
          placeholder="City, neighborhood, or address"
        />
        <Text style={formStyles.hint}>
          Pick a suggestion. Dealers search nearby buyers by this pin, not a typed city name.
        </Text>

        <Text style={formStyles.label}>Income (optional)</Text>
        <TextInput
          style={formStyles.input}
          value={income}
          onChangeText={setIncome}
          keyboardType="number-pad"
          placeholder="Annual household income"
        />
        <Text style={formStyles.label}>Credit score (optional)</Text>
        <TextInput
          style={formStyles.input}
          value={creditScore}
          onChangeText={setCreditScore}
          keyboardType="number-pad"
          placeholder="e.g. 720"
        />

        <Text style={formStyles.label}>How you'll pay</Text>
        <ChipRow options={PAYMENT_OPTIONS} value={payment} onChange={setPayment} />

        <Text style={formStyles.label}>Financing</Text>
        <ChipRow options={PREAPPROVED_OPTIONS} value={preapproved} onChange={setPreapproved} />

        <Text style={formStyles.label}>Current vehicle / trade-in</Text>
        <TextInput
          style={formStyles.input}
          value={currentVehicle}
          onChangeText={setCurrentVehicle}
          placeholder="2018 Honda CR-V, or leave blank"
        />
        <Text style={formStyles.hint}>Salespeople use this to structure a trade. Skip if you don't have one.</Text>

        <Text style={formStyles.label}>Open connections</Text>
        <Text style={formStyles.hint}>
          How many dealership chats you can keep at once. At the cap, your profile is not live until a chat is muted or deleted.
        </Text>
        <TouchableOpacity style={styles.toggle} onPress={() => setUnlimited(!unlimited)} activeOpacity={0.8}>
          <Ionicons name={unlimited ? "checkbox" : "square-outline"} size={22} color={unlimited ? colors.brand : colors.textMuted} />
          <Text style={styles.toggleLabel}>No limit</Text>
        </TouchableOpacity>
        {unlimited ? null : (
          <TextInput
            style={[formStyles.input, { marginTop: 10 }]}
            value={limitText}
            onChangeText={setLimitText}
            keyboardType="number-pad"
            placeholder="5"
          />
        )}

        {error ? <Text style={formStyles.error}>{error}</Text> : null}
      </FormScaffold>
    </GuestGate>
  );
}

const styles = StyleSheet.create({
  photoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  photo: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.wash,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  photoImage: {
    width: "100%",
    height: "100%",
  },
  photoLabel: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    color: colors.brand,
  },
  toggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 10,
  },
  toggleLabel: {
    fontFamily: fonts.regular,
    fontSize: 15,
    color: colors.text,
  },
});
