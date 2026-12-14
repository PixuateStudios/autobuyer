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

function Pills({
  options,
  value,
  onChange,
}: {
  options: string[];
  value: string;
  onChange: (next: string) => void;
}) {
  return (
    <View style={styles.pills}>
      {options.map((option) => {
        const on = value === option;
        return (
          <TouchableOpacity key={option} style={[styles.pill, on && styles.pillOn]} onPress={() => onChange(on ? "" : option)}>
            <Text style={[styles.pillText, on && styles.pillTextOn]}>{option}</Text>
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
        <View style={styles.card}>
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
            <View style={styles.photoCopy}>
              <Text style={styles.photoLabel}>{profile.photoUrl ? "Change photo" : "Add a photo"}</Text>
              <Text style={styles.note}>Dealers see this on your profile.</Text>
            </View>
          </TouchableOpacity>
          <Text style={styles.cardLabel}>Name</Text>
          <View style={styles.split}>
            <TextInput
              style={[styles.field, formStyles.flex]}
              value={firstName}
              onChangeText={setFirstName}
              placeholder="First"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="words"
            />
            <TextInput
              style={[styles.field, formStyles.flex]}
              value={lastName}
              onChangeText={setLastName}
              placeholder="Last"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="words"
            />
          </View>
          <Text style={styles.cardLabel}>About</Text>
          <TextInput
            style={styles.area}
            value={bio}
            onChangeText={setBio}
            placeholder="Commute, family, and what a good deal looks like."
            placeholderTextColor={colors.textMuted}
            multiline
            scrollEnabled={false}
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardLabel}>Location</Text>
          <LocationSearch
            appearance="plain"
            value={location}
            onChangeText={setLocation}
            onResolved={setPlace}
            placeholder="City, neighborhood, or address"
          />
          <Text style={styles.note}>Pick a suggestion. Dealers search nearby buyers by this pin.</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardLabel}>Income</Text>
          <TextInput
            style={styles.field}
            value={income}
            onChangeText={setIncome}
            keyboardType="number-pad"
            placeholder="Optional"
            placeholderTextColor={colors.textMuted}
          />
          <Text style={styles.cardLabel}>Credit score</Text>
          <TextInput
            style={styles.field}
            value={creditScore}
            onChangeText={setCreditScore}
            keyboardType="number-pad"
            placeholder="Optional"
            placeholderTextColor={colors.textMuted}
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardLabel}>How you'll pay</Text>
          <Pills options={PAYMENT_OPTIONS} value={payment} onChange={setPayment} />
          <Text style={styles.cardLabel}>Financing</Text>
          <Pills options={PREAPPROVED_OPTIONS} value={preapproved} onChange={setPreapproved} />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardLabel}>Current vehicle</Text>
          <TextInput
            style={styles.field}
            value={currentVehicle}
            onChangeText={setCurrentVehicle}
            placeholder="2018 Honda CR-V, or leave blank"
            placeholderTextColor={colors.textMuted}
          />
          <Text style={styles.note}>Salespeople use this to structure a trade.</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardLabel}>Open connections</Text>
          <Text style={styles.note}>
            How many dealership chats you can keep at once. At the cap, your profile is not live until a chat is muted or deleted.
          </Text>
          <View style={styles.pills}>
            <TouchableOpacity style={[styles.pill, unlimited && styles.pillOn]} onPress={() => setUnlimited(!unlimited)}>
              <Text style={[styles.pillText, unlimited && styles.pillTextOn]}>No limit</Text>
            </TouchableOpacity>
          </View>
          {unlimited ? null : (
            <TextInput
              style={styles.field}
              value={limitText}
              onChangeText={setLimitText}
              keyboardType="number-pad"
              placeholder="5"
              placeholderTextColor={colors.textMuted}
            />
          )}
        </View>

        {error ? <Text style={formStyles.error}>{error}</Text> : null}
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
  area: {
    minHeight: 110,
    borderRadius: 12,
    backgroundColor: colors.background,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fonts.regular,
    fontSize: 16,
    color: colors.text,
    textAlignVertical: "top",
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
  photoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  photo: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  photoImage: {
    width: "100%",
    height: "100%",
  },
  photoCopy: {
    flex: 1,
    gap: 2,
  },
  photoLabel: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    color: colors.text,
  },
});
