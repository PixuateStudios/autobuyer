import { TAB_BAR_HEIGHT } from "@/components/AppTabBar";
import { GuestBanner } from "@/components/GuestBanner";
import { BrandLogo, BRAND_LOGO_HEIGHT, TAB_HEADER_PAD_TOP, TAB_HEADER_PAD_X } from "@/components/ScreenHeader";
import { colors, fonts } from "@/constants/theme";
import {
  displayProfileName,
  formatPreference,
  preferenceMeta,
  hasDiscoverableLocation,
  interestMeta,
  interestTitle,
  isProfileLive,
  isUnderConnectionCap,
} from "@/lib/buyer";
import { FloorCodeSheet } from "@/components/FloorCodeSheet";
import { InfoTip } from "@/components/InfoTip";
import { promptProfilePhoto } from "@/lib/avatar";
import { useAuth } from "@/lib/auth";
import { useBuyer } from "@/lib/buyerProfile";
import { openCreateAccount, promptCreateAccount } from "@/lib/guest";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean).slice(0, 2);
  const letters = parts.map((part) => part[0]?.toUpperCase() ?? "").join("");
  return letters || "B";
}

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { logout, guest, exitGuest } = useAuth();
  const { profile, loading, error, setPhoto, removePhoto, saveProfile, activeConnectionCount } = useBuyer();
  const live = isProfileLive(profile, activeConnectionCount);
  const paused = profile.acceptingChats === false;
  const [photoBusy, setPhotoBusy] = useState(false);
  const [floorOpen, setFloorOpen] = useState(false);

  return (
    <View style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: TAB_BAR_HEIGHT + insets.bottom }}
      >
        <View style={styles.bannerBleed} />
        <View style={[styles.cover, { height: 132 + insets.top }]}>
          <View style={[styles.coverBar, { paddingTop: insets.top + TAB_HEADER_PAD_TOP }]}>
            <BrandLogo height={BRAND_LOGO_HEIGHT} tintColor="#FFFFFF" />
          </View>
        </View>

        <View style={styles.hero}>
          <TouchableOpacity
            style={styles.avatarBtn}
            activeOpacity={0.85}
            onPress={() =>
              guest
                ? promptCreateAccount("Create an account to add your photo.")
                : promptProfilePhoto({
                hasPhoto: !!profile.photoUrl,
                onPicked: async (uri) => {
                  setPhotoBusy(true);
                  try {
                    await setPhoto(uri);
                  } finally {
                    setPhotoBusy(false);
                  }
                },
                onRemoved: () => removePhoto(),
              })
            }
          >
            <View style={styles.avatar}>
              {profile.photoUrl ? (
                <Image source={{ uri: profile.photoUrl }} style={styles.avatarImage} contentFit="cover" />
              ) : (
                <Text style={styles.avatarText}>{initials(profile.name)}</Text>
              )}
              {photoBusy ? (
                <View style={styles.avatarBusy}>
                  <ActivityIndicator color="#FFFFFF" />
                </View>
              ) : null}
            </View>
            {guest ? null : (
              <View style={styles.cameraBadge}>
                <Ionicons name="camera" size={14} color={colors.onBrand} />
              </View>
            )}
          </TouchableOpacity>
          <Text style={styles.name}>{displayProfileName(profile)}</Text>
          <TouchableOpacity
            style={[styles.livePill, live ? styles.liveOn : styles.liveOff]}
            activeOpacity={0.8}
            disabled={guest || loading}
            onPress={() => {
              if (loading || (!live && !paused)) return;
              void saveProfile({ acceptingChats: paused });
            }}
          >
            <View style={[styles.liveDot, live ? styles.liveDotOn : styles.liveDotOff]} />
            <Text style={[styles.liveLabel, live ? styles.liveLabelOn : styles.liveLabelOff]}>
              {live ? "Live" : "Not live"}
            </Text>
          </TouchableOpacity>
          {guest ? null : (
            <Text style={styles.liveHint}>
              {live
                ? "Tap to stop new conversations."
                : paused
                  ? "Tap to start getting new conversations."
                  : !hasDiscoverableLocation(profile)
                    ? "Add a location to go live."
                    : !isUnderConnectionCap(profile, activeConnectionCount)
                          ? "At your connection limit."
                          : "Not visible to new conversations."}
            </Text>
          )}
          {profile.location ? <Text style={styles.headline}>{profile.location}</Text> : null}
          <TouchableOpacity
            style={styles.editBtn}
            activeOpacity={0.8}
            onPress={() => (guest ? promptCreateAccount() : router.push("/profile-edit"))}
          >
            <Text style={styles.editLabel}>Edit profile</Text>
          </TouchableOpacity>
        </View>

        <GuestBanner />

        <TouchableOpacity
          style={styles.card}
          activeOpacity={0.8}
          onPress={() => (guest ? promptCreateAccount("Create an account to show your code at a dealership.") : setFloorOpen(true))}
        >
          <View style={styles.cardHead}>
            <Text style={styles.cardTitle}>At the dealership</Text>
            <Ionicons name="qr-code-outline" size={20} color={colors.brand} />
          </View>
          <Text style={styles.about}>
            Show a salesperson your code. They scan it once and can start a chat, even if they still need the sales app.
          </Text>
          <Text style={styles.floorAction}>Show QR code</Text>
        </TouchableOpacity>

        {loading ? <ActivityIndicator style={{ marginTop: 16 }} color={colors.primary} /> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}

        <View style={styles.card}>
          <Text style={[styles.cardTitle, { marginBottom: 8 }]}>About</Text>
          <Text style={styles.about}>
            {profile.bio.trim() ||
              "Add a short intro so salespeople know who you are — commute, family, and what a good deal looks like."}
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHead}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flex: 1 }}>
              <Text style={styles.cardTitle}>Looking for</Text>
              <InfoTip
                title="Vehicle interests"
                body="A body style is enough. Add a make or model only if you have one in mind. Dealers match you to stock from these."
              />
            </View>
            <TouchableOpacity
              style={profile.interests.length ? styles.addMoreBtn : styles.addBtn}
              onPress={() => (guest ? promptCreateAccount() : router.push("/interest-edit"))}
            >
              {profile.interests.length ? (
                <Text style={styles.addMore}>Add More</Text>
              ) : (
                <Ionicons name="add" size={18} color={colors.onBrand} />
              )}
            </TouchableOpacity>
          </View>
          {profile.interests.length ? (
            profile.interests.map((interest, index) => (
              <TouchableOpacity
                key={interest.id}
                style={[styles.experience, styles.interestRow, index < profile.interests.length - 1 && styles.experienceDivider]}
                onPress={() =>
                  guest ? promptCreateAccount() : router.push({ pathname: "/interest-edit", params: { id: interest.id } })
                }
              >
                <View style={styles.expCopy}>
                  <Text style={styles.expTitle}>{interestTitle(interest) || "Vehicle"}</Text>
                  <Text style={styles.expMeta}>{interestMeta(interest) || "Tap to add years and details"}</Text>
                  {interest.color || interest.condition ? (
                    <Text style={styles.expTags} numberOfLines={1}>
                      {[interest.condition, interest.color].filter(Boolean).join(" · ")}
                    </Text>
                  ) : null}
                </View>
                <Ionicons name="create-outline" size={16} color={colors.brand} />
              </TouchableOpacity>
            ))
          ) : (
            <TouchableOpacity onPress={() => (guest ? promptCreateAccount() : router.push("/interest-edit"))}>
              <Text style={styles.emptyCopy}>Name the vehicles you want. Dealers unlock an interest to chat.</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.card}>
          <View style={styles.cardHead}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flex: 1 }}>
              <Text style={styles.cardTitle}>Advanced Filters</Text>
              <InfoTip
                title="Advanced Filters"
                body="Price, monthly payment, kilometres, and tags apply across every vehicle interest. Tags are things like AWD or 7 seats — not a specific model."
              />
            </View>
            <TouchableOpacity
              style={styles.addBtn}
              onPress={() => (guest ? promptCreateAccount() : router.push("/preference-edit"))}
            >
              <Ionicons name="add" size={18} color={colors.onBrand} />
            </TouchableOpacity>
          </View>
          {profile.preferences.filter((pref) => pref.kind !== "location").length || profile.filterTags.length ? (
            <View style={styles.chips}>
              {profile.preferences.filter((pref) => pref.kind !== "location").map((pref) => (
                  <TouchableOpacity
                    key={pref.id}
                    style={styles.chip}
                    onPress={() =>
                      guest
                        ? promptCreateAccount()
                        : router.push({ pathname: "/preference-edit", params: { id: pref.id } })
                    }
                  >
                    <Text style={styles.chipLabel}>
                      {preferenceMeta(pref.kind).title} = {formatPreference(pref)}
                    </Text>
                  </TouchableOpacity>
              ))}
              {profile.filterTags.map((tag) => (
                <View key={tag} style={styles.chip}>
                  <Text style={styles.chipLabel}>{tag}</Text>
                </View>
              ))}
            </View>
          ) : (
            <TouchableOpacity onPress={() => (guest ? promptCreateAccount() : router.push("/preference-edit"))}>
              <Text style={styles.emptyCopy}>Price, payment, kilometres, and tags — the filters salespeople scan first.</Text>
            </TouchableOpacity>
          )}
        </View>

        {guest ? (
          <>
            <TouchableOpacity style={styles.createBtn} activeOpacity={0.85} onPress={openCreateAccount}>
              <Text style={styles.createLabel}>Create account</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.signOutBtn}
              activeOpacity={0.8}
              onPress={() => router.push("/login")}
            >
              <Text style={styles.signOutLabel}>Log in</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.signOutBtn}
              activeOpacity={0.8}
              onPress={async () => {
                await exitGuest();
                router.replace("/onboarding");
              }}
            >
              <Text style={styles.signOutLabel}>Leave preview</Text>
            </TouchableOpacity>
          </>
        ) : (
          <TouchableOpacity style={styles.signOutBtn} activeOpacity={0.8} onPress={() => logout()}>
            <Text style={styles.signOutLabel}>Sign out</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
      <FloorCodeSheet open={floorOpen} onClose={() => setFloorOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  bannerBleed: {
    height: 800,
    marginTop: -800,
    backgroundColor: "#08498B",
  },
  cover: {
    backgroundColor: "#08498B",
  },
  coverBar: {
    paddingHorizontal: TAB_HEADER_PAD_X,
  },
  hero: {
    paddingHorizontal: 20,
    marginTop: -36,
    marginBottom: 8,
  },
  avatarBtn: {
    alignSelf: "flex-start",
  },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: "#0A1B4A",
    borderWidth: 4,
    borderColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarImage: {
    ...StyleSheet.absoluteFillObject,
  },
  avatarBusy: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(6,16,42,0.45)",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontFamily: fonts.display,
    fontSize: 28,
    color: "#FFFFFF",
  },
  cameraBadge: {
    position: "absolute",
    right: 2,
    bottom: 2,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.brand,
    borderWidth: 2,
    borderColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
  name: {
    marginTop: 12,
    fontFamily: fonts.display,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.6,
    color: colors.text,
  },
  livePill: {
    marginTop: 8,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  liveOn: {
    backgroundColor: "#DCFCE7",
  },
  liveOff: {
    backgroundColor: colors.wash,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  liveDotOn: {
    backgroundColor: colors.green,
  },
  liveDotOff: {
    backgroundColor: colors.textMuted,
  },
  liveLabel: {
    fontFamily: fonts.semibold,
    fontSize: 13,
  },
  liveLabelOn: {
    color: "#166534",
  },
  liveLabelOff: {
    color: colors.textMuted,
  },
  liveHint: {
    marginTop: 6,
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.textMuted,
  },
  headline: {
    marginTop: 6,
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 21,
    color: colors.textSecondary,
  },
  editBtn: {
    marginTop: 14,
    height: 40,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.brand,
    paddingHorizontal: 16,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  editLabel: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: colors.brand,
  },
  error: {
    marginTop: 12,
    paddingHorizontal: 20,
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.red,
  },
  card: {
    marginTop: 12,
    marginHorizontal: 16,
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 16,
  },
  cardHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  cardTitle: {
    fontFamily: fonts.displaySemi,
    fontSize: 18,
    color: colors.text,
  },
  about: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 21,
    color: colors.textSecondary,
  },
  floorAction: {
    marginTop: 10,
    fontFamily: fonts.semibold,
    fontSize: 15,
    color: colors.brand,
  },
  experience: {
    paddingVertical: 10,
  },
  interestRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  experienceDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  expCopy: {
    flex: 1,
  },
  expTitle: {
    fontFamily: fonts.semibold,
    fontSize: 16,
    color: colors.text,
  },
  expMeta: {
    marginTop: 2,
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.textSecondary,
  },
  expTags: {
    marginTop: 4,
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.textMuted,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.chipBorder,
    backgroundColor: colors.background,
  },
  chipLabel: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: colors.text,
  },
  emptyCopy: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textMuted,
  },
  addBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.brand,
    alignItems: "center",
    justifyContent: "center",
  },
  addMoreBtn: {
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  addMore: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: colors.brand,
  },
  createBtn: {
    marginTop: 20,
    marginHorizontal: 20,
    height: 52,
    borderRadius: 16,
    backgroundColor: colors.brand,
    alignItems: "center",
    justifyContent: "center",
  },
  createLabel: {
    fontFamily: fonts.semibold,
    fontSize: 16,
    color: colors.onBrand,
  },
  signOutBtn: {
    marginTop: 8,
    marginHorizontal: 20,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  signOutLabel: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    color: colors.textMuted,
  },
});
