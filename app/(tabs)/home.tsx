import { TAB_BAR_HEIGHT } from "@/components/AppTabBar";
import { GuestBanner } from "@/components/GuestBanner";
import { HomeBanner } from "@/components/HomeBanner";
import { InfoTip } from "@/components/InfoTip";
import { ProfilePulse } from "@/components/ProfilePulse";
import { VehicleAdModal, vehicleToAd, type VehicleAd } from "@/components/VehicleAdModal";
import { colors, fonts } from "@/constants/theme";
import { useAuth } from "@/lib/auth";
import { useBuyer } from "@/lib/buyerProfile";
import { isMuted, useChat } from "@/lib/chat";
import { GUEST_UID, GUEST_VEHICLES } from "@/lib/guest";
import { bindHomeScroller, homeTourSnapshot, noteHomeScroll, remeasureTour } from "@/lib/homeTour";
import { listenOfferBoards, vehiclePhotoSource, type OfferedVehicle } from "@/lib/vehicles";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type ActivityItem = {
  id: string;
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  unread?: boolean;
  onPress?: () => void;
};

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { user, guest } = useAuth();
  const { profile } = useBuyer();
  const { conversations, otherName, previewFor, isUnread } = useChat();
  const [toYou, setToYou] = useState<OfferedVehicle[]>([]);
  const [toOthers, setToOthers] = useState<OfferedVehicle[]>([]);
  const [ad, setAd] = useState<VehicleAd | null>(null);
  const [adChatId, setAdChatId] = useState<string | undefined>();
  const [adFromYou, setAdFromYou] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  useLayoutEffect(() => {
    bindHomeScroller((y) => {
      scrollRef.current?.scrollTo({ y, animated: true });
    });
    return () => bindHomeScroller(null);
  }, []);
  const preview = guest && !user;
  const myUid = user?.uid ?? (preview ? GUEST_UID : "");
  const offeredIds = conversations
    .map((conv) => conv.latestOfferedVehicleId)
    .filter((id): id is string => !!id);
  const offeredKey = offeredIds.join("|");

  useEffect(() => {
    if (preview) {
      setToYou(GUEST_VEHICLES.filter((item) => item.offeredToBuyerId === GUEST_UID));
      setToOthers(GUEST_VEHICLES.filter((item) => item.offeredToBuyerId !== GUEST_UID));
      return;
    }
    if (!myUid) {
      setToYou([]);
      setToOthers([]);
      return;
    }
    const ids = offeredKey ? offeredKey.split("|") : [];
    return listenOfferBoards(
      profile.lat != null && profile.lng != null ? { lat: profile.lat, lng: profile.lng } : null,
      myUid,
      () => ids,
      (boards) => {
        setToYou(boards.toYou);
        setToOthers(boards.toOthers);
      }
    );
  }, [myUid, offeredKey, preview, profile.lat, profile.lng]);

  const activity = useMemo<ActivityItem[]>(() => {
    if (!myUid) return [];
    return conversations
      .filter((conv) => !isMuted(conv, myUid))
      .slice(0, 3)
      .map((conv) => ({
        id: conv.id,
        title: otherName(conv, myUid),
        subtitle: previewFor(conv),
        icon: "chatbubble-ellipses-outline" as const,
        unread: isUnread(conv),
        onPress: () => router.push({ pathname: "/chat/[id]", params: { id: conv.id } }),
      }));
  }, [conversations, isUnread, myUid, otherName, previewFor]);

  const openOffer = (vehicle: OfferedVehicle, fromYou: boolean) => {
    const live = new Set(conversations.map((conv) => conv.id));
    const linked =
      (vehicle.offeredConversationId && live.has(vehicle.offeredConversationId) && vehicle.offeredConversationId) ||
      conversations.find((conv) => conv.latestOfferedVehicleId === vehicle.id)?.id ||
      (fromYou && vehicle.sellerId ? conversations.find((conv) => conv.users.includes(vehicle.sellerId))?.id : undefined);
    setAdFromYou(fromYou);
    setAdChatId(linked);
    setAd(vehicleToAd(vehicle));
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={(event) => {
          noteHomeScroll(event.nativeEvent.contentOffset.y);
          if (homeTourSnapshot().tour) remeasureTour();
        }}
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

          <ProfilePulse />

          {activity.length ? (
            <>
              <Text style={styles.sectionLabel}>Activity</Text>
              <View style={styles.feed}>
                {activity.map((item, index) => (
                  <TouchableOpacity
                    key={item.id}
                    style={[styles.feedRow, index === activity.length - 1 && styles.feedRowLast]}
                    onPress={item.onPress}
                    activeOpacity={0.7}
                  >
                    <View style={styles.feedIcon}>
                      <Ionicons name={item.icon} size={18} color={colors.brand} />
                      {item.unread ? <View style={styles.feedDot} /> : null}
                    </View>
                    <View style={styles.rowCopy}>
                      <Text style={styles.rowTitle}>{item.title}</Text>
                      <Text style={styles.rowDetail} numberOfLines={2}>
                        {item.subtitle}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
                  </TouchableOpacity>
                ))}
              </View>
            </>
          ) : null}

          <OfferSection
            title="Recently offered (To you)"
            tip="Vehicles a dealership offered you. They stay here so you can look at them again."
            vehicles={toYou}
            emptyTitle="Nothing offered to you yet"
            emptyCopy="When a dealership sends you a vehicle in chat, it shows up here."
            onOpen={(vehicle) => openOffer(vehicle, true)}
          />
          <OfferSection
            title="Offered to Others"
            tip="Vehicles offered to someone else. After that chat is deleted, the car can show up here for buyers nearby."
            vehicles={toOthers}
            emptyTitle="No offers from other chats yet"
            emptyCopy="When another buyer’s offer chat is deleted, that vehicle can land here."
            onOpen={(vehicle) => openOffer(vehicle, false)}
          />
        </View>
      </ScrollView>
      <VehicleAdModal
        ad={ad}
        conversationId={adChatId}
        showInterest={!adFromYou && !adChatId}
        onClose={() => {
          setAd(null);
          setAdChatId(undefined);
          setAdFromYou(false);
        }}
      />
    </View>
  );
}

function OfferSection({
  title,
  tip,
  vehicles,
  emptyTitle,
  emptyCopy,
  onOpen,
}: {
  title: string;
  tip: string;
  vehicles: OfferedVehicle[];
  emptyTitle: string;
  emptyCopy: string;
  onOpen: (vehicle: OfferedVehicle) => void;
}) {
  return (
    <View>
      <View style={styles.sectionHead}>
        <Text style={[styles.sectionLabel, styles.sectionLabelTight]}>{title}</Text>
        <InfoTip title={title} body={tip} />
      </View>
      {vehicles.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.offerRow}>
          {vehicles.map((vehicle) => (
            <TouchableOpacity key={vehicle.id} style={styles.offerCard} onPress={() => onOpen(vehicle)} activeOpacity={0.85}>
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
          <Text style={styles.rowTitle}>{emptyTitle}</Text>
          <Text style={styles.emptyCopy}>{emptyCopy}</Text>
        </View>
      )}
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
  sectionLabelTight: {
    flexShrink: 1,
    marginBottom: 0,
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
  feedDot: {
    position: "absolute",
    top: -2,
    right: -2,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.brand,
    borderWidth: 2,
    borderColor: colors.surface,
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
