import { TAB_BAR_HEIGHT } from "@/components/AppTabBar";
import { GuestBanner } from "@/components/GuestBanner";
import { HomeBanner } from "@/components/HomeBanner";
import { InfoTip } from "@/components/InfoTip";
import { VehicleAdModal, vehicleToAd, type VehicleAd } from "@/components/VehicleAdModal";
import { colors, fonts } from "@/constants/theme";
import { useAuth } from "@/lib/auth";
import { missingToBeFound } from "@/lib/buyer";
import { useBuyer } from "@/lib/buyerProfile";
import { conversationPreview, isMuted, useChat } from "@/lib/chat";
import { GUEST_UID, GUEST_VEHICLES } from "@/lib/guest";
import { listenRecentVehicles, vehiclePhotoSource, type OfferedVehicle } from "@/lib/vehicles";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type ActivityItem = {
  id: string;
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress?: () => void;
};

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { user, guest } = useAuth();
  const { profile } = useBuyer();
  const { conversations, otherName, convKeyFor } = useChat();
  const [vehicles, setVehicles] = useState<OfferedVehicle[]>([]);
  const [ad, setAd] = useState<VehicleAd | null>(null);
  const myUid = user?.uid ?? (guest ? GUEST_UID : "");

  useEffect(() => {
    if (guest) {
      setVehicles(GUEST_VEHICLES);
      return;
    }
    return listenRecentVehicles(
      profile.lat != null && profile.lng != null ? { lat: profile.lat, lng: profile.lng } : null,
      setVehicles,
      myUid
    );
  }, [guest, myUid, profile.lat, profile.lng]);

  const toBeFound = useMemo(() => missingToBeFound(profile), [profile]);

  const activity = useMemo<ActivityItem[]>(() => {
    const items: ActivityItem[] = [];
    if (myUid) {
      conversations
        .filter((conv) => !isMuted(conv, myUid))
        .slice(0, 3)
        .forEach((conv) => {
          items.push({
            id: conv.id,
            title: otherName(conv, myUid),
            subtitle: conversationPreview(conv, convKeyFor(conv)),
            icon: "chatbubble-ellipses-outline",
            onPress: () => router.push({ pathname: "/chat/[id]", params: { id: conv.id } }),
          });
        });
    }
    if (guest) {
      return items.slice(0, 3);
    }
    if (!profile.interests.length) {
      items.push({
        id: "add-interest",
        title: "Add a vehicle you want",
        subtitle: "Interests help dealerships find you.",
        icon: "car-sport-outline",
        onPress: () => router.push("/interest-edit"),
      });
    }
    if (toBeFound.length && !profile.bio.trim()) {
      items.push({
        id: "finish-profile",
        title: "Finish your buyer profile",
        subtitle: "A complete profile gets noticed.",
        icon: "person-outline",
        onPress: () => router.push("/profile-edit"),
      });
    }
    if (!items.length) {
      items.push({
        id: "live",
        title: toBeFound.length ? "Waiting on a few details" : "You’re live",
        subtitle: toBeFound.length
          ? "Dealerships will see you once setup is done."
          : "Dealerships will message when they have a fit.",
        icon: toBeFound.length ? "time-outline" : "checkmark-circle-outline",
      });
    }
    return items.slice(0, 3);
  }, [conversations, convKeyFor, guest, myUid, otherName, profile.bio, profile.interests.length, toBeFound.length]);

  return (
    <View style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: TAB_BAR_HEIGHT + insets.bottom + 8 },
        ]}
      >
        <View style={styles.bannerBleed} />
        <HomeBanner />

        <View style={styles.body}>
          <View style={styles.guestSlot}>
            <GuestBanner />
          </View>

          {guest ? null : toBeFound.length ? (
            <View style={styles.setupCard}>
              <Text style={styles.setupKicker}>To be found</Text>
              <Text style={styles.setupTitle}>Finish these so dealers can see you</Text>
              {toBeFound.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={styles.setupRow}
                  onPress={() => router.push(item.href)}
                  activeOpacity={0.75}
                >
                  <View style={styles.setupCopy}>
                    <Text style={styles.rowTitle}>{item.title}</Text>
                    <Text style={styles.rowDetail}>{item.hint}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                </TouchableOpacity>
              ))}
            </View>
          ) : null}

          <Text style={styles.sectionLabel}>Activity</Text>
          <View style={styles.feed}>
            {activity.map((item, index) => (
              <TouchableOpacity
                key={item.id}
                style={[styles.feedRow, index === activity.length - 1 && styles.feedRowLast]}
                onPress={item.onPress}
                disabled={!item.onPress}
                activeOpacity={item.onPress ? 0.7 : 1}
              >
                <View style={styles.feedIcon}>
                  <Ionicons name={item.icon} size={18} color={colors.brand} />
                </View>
                <View style={styles.rowCopy}>
                  <Text style={styles.rowTitle}>{item.title}</Text>
                  <Text style={styles.rowDetail} numberOfLines={2}>
                    {item.subtitle}
                  </Text>
                </View>
                {item.onPress ? <Ionicons name="chevron-forward" size={14} color={colors.textMuted} /> : null}
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.sectionHead}>
            <Text style={[styles.sectionLabel, { marginBottom: 0 }]}>Recently offered</Text>
            <InfoTip
              title="Recently offered"
              body="When a dealership offers a vehicle in chat and that chat is deleted, the car can show up here for other buyers nearby. Tap I’m interested to flag that lead. The dealership can message you after they buy it."
            />
          </View>
          {vehicles.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.offerRow}>
              {vehicles.map((vehicle) => (
                <TouchableOpacity
                  key={vehicle.id}
                  style={styles.offerCard}
                  onPress={() => setAd(vehicleToAd(vehicle))}
                  activeOpacity={0.85}
                >
                  {vehicle.photo ? (
                    <Image source={vehiclePhotoSource(vehicle.photo)} style={styles.offerPhoto} contentFit="cover" />
                  ) : (
                    <View style={styles.offerPhoto} />
                  )}
                  <View style={styles.offerCopy}>
                    <Text style={styles.offerTitle} numberOfLines={2}>
                      {vehicle.title}
                    </Text>
                    <Text style={styles.offerMeta} numberOfLines={1}>
                      {[vehicle.priceLabel, vehicle.detail].filter(Boolean).join(" · ")}
                    </Text>
                    <Text style={styles.offerDealer} numberOfLines={1}>
                      {vehicle.dealer}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          ) : (
            <View style={styles.emptyCard}>
              <Text style={styles.rowTitle}>No offers nearby yet</Text>
              <Text style={styles.emptyCopy}>When a dealership offers a vehicle to someone near you, it will land here.</Text>
            </View>
          )}
        </View>
      </ScrollView>
      <VehicleAdModal ad={ad} showInterest onClose={() => setAd(null)} />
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
  scrollContent: {
    flexGrow: 1,
    backgroundColor: colors.background,
  },
  body: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 22,
    backgroundColor: colors.background,
  },
  guestSlot: {
    marginHorizontal: -20,
    marginBottom: 4,
  },
  setupCard: {
    marginBottom: 8,
    borderRadius: 20,
    backgroundColor: colors.surface,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 8,
  },
  setupKicker: {
    fontFamily: fonts.semibold,
    fontSize: 11,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    color: colors.brand,
  },
  setupTitle: {
    marginTop: 4,
    marginBottom: 4,
    fontFamily: fonts.displaySemi,
    fontSize: 17,
    color: colors.text,
  },
  setupRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    gap: 12,
  },
  setupCopy: {
    flex: 1,
  },
  sectionHead: {
    marginTop: 28,
    marginBottom: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  sectionLabel: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    letterSpacing: 0.7,
    textTransform: "uppercase",
    color: colors.textMuted,
    marginBottom: 12,
  },
  feed: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    overflow: "hidden",
  },
  feedRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  feedRowLast: {
    borderBottomWidth: 0,
  },
  feedIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.wash,
    alignItems: "center",
    justifyContent: "center",
  },
  rowCopy: {
    flex: 1,
  },
  rowTitle: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    color: colors.text,
  },
  rowDetail: {
    marginTop: 3,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 18,
    color: colors.textMuted,
  },
  offerRow: {
    gap: 12,
    paddingRight: 8,
  },
  offerCard: {
    width: 188,
    backgroundColor: colors.surface,
    borderRadius: 20,
    overflow: "hidden",
  },
  offerPhoto: {
    width: "100%",
    height: 124,
    backgroundColor: colors.wash,
  },
  offerCopy: {
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 12,
  },
  offerTitle: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    lineHeight: 18,
    color: colors.text,
  },
  offerMeta: {
    marginTop: 4,
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.textSecondary,
  },
  offerDealer: {
    marginTop: 6,
    fontFamily: fonts.semibold,
    fontSize: 11,
    color: colors.brandDark,
  },
  emptyCard: {
    borderRadius: 20,
    backgroundColor: colors.surface,
    padding: 18,
  },
  emptyCopy: {
    marginTop: 6,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 19,
    color: colors.textMuted,
  },
});
