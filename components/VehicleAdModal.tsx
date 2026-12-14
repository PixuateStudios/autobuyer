import { ImageLightbox } from "@/components/ImageLightbox";
import { colors, fonts } from "@/constants/theme";
import { useAuth } from "@/lib/auth";
import { getOfferedVehicle, markBuyerVehicleInterest, priceLabel, vehiclePhotoSource, type OfferedVehicle, type VehiclePhoto } from "@/lib/vehicles";
import { db } from "@/lib/firebase";
import { doc, getDoc } from "firebase/firestore";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Easing,
  ActivityIndicator,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export type VehicleAd = {
  vehicleId?: string;
  title: string;
  priceLabel: string;
  detail?: string;
  photo?: VehiclePhoto;
  photos?: VehiclePhoto[];
  make?: string;
  model?: string;
  year?: string;
  km?: number | null;
  bodyStyle?: string;
  condition?: string;
  fuel?: string;
  transmission?: string;
  drivetrain?: string;
  engine?: string;
  seats?: string;
  color?: string;
  dealer: string;
};

export function vehicleToAd(vehicle: OfferedVehicle): VehicleAd {
  return {
    vehicleId: vehicle.id,
    title: vehicle.title,
    priceLabel: vehicle.priceLabel,
    detail: vehicle.detail,
    photo: vehicle.photo,
    photos: vehicle.photos,
    make: vehicle.make,
    model: vehicle.model,
    year: vehicle.year,
    km: vehicle.km,
    bodyStyle: vehicle.bodyStyle,
    dealer: vehicle.dealer,
  };
}

function photosFrom(ad: VehicleAd, live?: OfferedVehicle | null) {
  const livePhotos = live?.photos?.length ? live.photos : live?.photo ? [live.photo] : [];
  const payload = ad.photos?.length ? ad.photos : ad.photo ? [ad.photo] : [];
  return livePhotos.length ? livePhotos : payload;
}

const SHEET_TRAVEL = Dimensions.get("window").height;

export function VehicleAdModal({
  ad,
  onClose,
  showInterest = false,
  conversationId,
}: {
  ad: VehicleAd | null;
  onClose: () => void;
  showInterest?: boolean;
  conversationId?: string;
}) {
  const insets = useSafeAreaInsets();
  const { user, guest } = useAuth();
  const [savingInterest, setSavingInterest] = useState(false);
  const [interestError, setInterestError] = useState("");
  const progress = useRef(new Animated.Value(0)).current;
  const closing = useRef(false);
  const [sheetWidth, setSheetWidth] = useState(Dimensions.get("window").width);
  const [page, setPage] = useState(0);
  const [live, setLive] = useState<OfferedVehicle | null>(null);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [storeName, setStoreName] = useState("");
  const [showMore, setShowMore] = useState(false);

  useEffect(() => {
    setPage(0);
    setLive(null);
    setInterestError("");
    setShowMore(false);
    if (!ad?.vehicleId || ad.vehicleId.startsWith("guest-")) return;
    getOfferedVehicle(ad.vehicleId).then(setLive).catch(() => setLive(null));
  }, [ad?.vehicleId]);

  useEffect(() => {
    const dealershipId = live?.dealershipId;
    const stored = live?.dealershipName?.trim() || "";
    const person = live?.sellerName?.trim() || "";
    if (stored && stored.toLowerCase() !== person.toLowerCase()) {
      setStoreName(stored);
    } else {
      setStoreName("");
    }
    if (!dealershipId || dealershipId.startsWith("guest-") || dealershipId.startsWith("demo-")) return;
    let cancelled = false;
    getDoc(doc(db, "sellers", dealershipId))
      .then((snap) => {
        if (cancelled) return;
        const name = snap.data()?.name;
        if (typeof name === "string" && name.trim()) setStoreName(name.trim());
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [live?.dealershipId, live?.dealershipName, live?.sellerName]);

  useEffect(() => {
    if (!ad) return;
    closing.current = false;
    Animated.timing(progress, {
      toValue: 1,
      duration: 280,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [ad, progress]);

  const dismiss = useCallback(() => {
    if (closing.current || !ad) return;
    closing.current = true;
    setLightbox(null);
    Animated.timing(progress, {
      toValue: 0,
      duration: 240,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      closing.current = false;
      if (finished) onClose();
    });
  }, [ad, onClose, progress]);

  const photos = useMemo(() => (ad ? photosFrom(ad, live) : []), [ad, live]);
  const title = live?.title || ad?.title || "Vehicle";
  const price = live ? priceLabel(live.price) : ad?.priceLabel;
  const dealer = live?.dealer || ad?.dealer;
  const salesperson = live?.sellerName?.trim() || "";
  const dealership =
    storeName && storeName.toLowerCase() !== salesperson.toLowerCase()
      ? storeName
      : "";
  const listedBy = [salesperson, dealership].filter(Boolean).join(" · ") || dealer;
  const year = live?.year || ad?.year;
  const make = live?.make || ad?.make;
  const model = live?.model || ad?.model;
  const body = live?.bodyStyle || ad?.bodyStyle;
  const km = live?.km ?? ad?.km;
  const more = [
    ["Condition", live?.condition || ad?.condition],
    ["Fuel", live?.fuel || ad?.fuel],
    ["Transmission", live?.transmission || ad?.transmission],
    ["Drivetrain", live?.drivetrain || ad?.drivetrain],
    ["Engine", live?.engine || ad?.engine],
    ["Seats", live?.seats || ad?.seats],
    ["Colour", live?.color || ad?.color],
  ].filter((row): row is [string, string] => Boolean(row[1]?.trim()));

  function onScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    setPage(Math.round(event.nativeEvent.contentOffset.x / Math.max(sheetWidth, 1)));
  }

  return (
    <Modal visible={!!ad} animationType="none" transparent onRequestClose={dismiss}>
      <View style={styles.wrap} pointerEvents="box-none">
        <Animated.View style={[styles.scrim, { opacity: progress }]} pointerEvents="none" />
        <Pressable style={styles.scrimHit} onPress={dismiss} />
        <Animated.View
          style={[
            styles.sheet,
            {
              paddingBottom: Math.max(insets.bottom, 16),
              transform: [
                {
                  translateY: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [SHEET_TRAVEL, 0],
                  }),
                },
              ],
            },
          ]}
          onLayout={(event) => setSheetWidth(event.nativeEvent.layout.width)}
        >
          <View style={styles.head}>
            <Text style={styles.kicker}>Listing</Text>
            <TouchableOpacity style={styles.close} onPress={dismiss}>
              <Ionicons name="close" size={20} color={colors.text} />
            </TouchableOpacity>
          </View>
          <ScrollView showsVerticalScrollIndicator={false}>
            {photos.length ? (
              <>
                <ScrollView
                  horizontal
                  pagingEnabled
                  showsHorizontalScrollIndicator={false}
                  onMomentumScrollEnd={onScroll}
                >
                  {photos.map((uri, index) => (
                    <TouchableOpacity
                      key={`${index}`}
                      activeOpacity={0.92}
                      onPress={() => setLightbox(index)}
                    >
                      <Image
                        source={vehiclePhotoSource(uri)}
                        style={[styles.hero, { width: sheetWidth }]}
                        contentFit="contain"
                      />
                    </TouchableOpacity>
                  ))}
                </ScrollView>
                {photos.length > 1 ? (
                  <View style={styles.dots}>
                    {photos.map((uri, index) => (
                      <View key={`${index}`} style={[styles.dot, index === page && styles.dotOn]} />
                    ))}
                  </View>
                ) : null}
              </>
            ) : (
              <View style={[styles.hero, { width: sheetWidth, backgroundColor: colors.wash }]} />
            )}
            <View style={styles.body}>
              {price ? <Text style={styles.price}>{price}</Text> : null}
              <Text style={styles.title}>{title}</Text>
              <View style={styles.facts}>
                {make ? (
                  <View style={styles.fact}>
                    <Text style={styles.factLabel}>Make</Text>
                    <Text style={styles.factValue}>{make}</Text>
                  </View>
                ) : null}
                {model ? (
                  <View style={styles.fact}>
                    <Text style={styles.factLabel}>Model</Text>
                    <Text style={styles.factValue}>{model}</Text>
                  </View>
                ) : null}
                {year ? (
                  <View style={styles.fact}>
                    <Text style={styles.factLabel}>Year</Text>
                    <Text style={styles.factValue}>{year}</Text>
                  </View>
                ) : null}
                {body ? (
                  <View style={styles.fact}>
                    <Text style={styles.factLabel}>Body</Text>
                    <Text style={styles.factValue}>{body}</Text>
                  </View>
                ) : null}
                {km != null ? (
                  <View style={styles.fact}>
                    <Text style={styles.factLabel}>Kilometres</Text>
                    <Text style={styles.factValue}>{Math.round(km).toLocaleString()} km</Text>
                  </View>
                ) : null}
                {showMore
                  ? more.map(([label, value]) => (
                      <View key={label} style={styles.fact}>
                        <Text style={styles.factLabel}>{label}</Text>
                        <Text style={styles.factValue}>{value}</Text>
                      </View>
                    ))
                  : null}
              </View>
              {more.length ? (
                <TouchableOpacity style={styles.moreBtn} onPress={() => setShowMore((open) => !open)}>
                  <Text style={styles.moreText}>{showMore ? "See less" : "See more"}</Text>
                </TouchableOpacity>
              ) : null}
              <View style={styles.seller}>
                <Text style={styles.factLabel}>Listed by</Text>
                <Text style={styles.sellerName}>{listedBy}</Text>
              </View>
              {conversationId ? (
                <TouchableOpacity
                  style={styles.interestBtn}
                  onPress={() => {
                    const id = conversationId;
                    onClose();
                    router.push({ pathname: "/chat/[id]", params: { id } });
                  }}
                >
                  <Text style={styles.interestText}>Open chat</Text>
                </TouchableOpacity>
              ) : showInterest && ad?.vehicleId && !ad.vehicleId.startsWith("guest-") && user && !guest ? (
                <>
                  <TouchableOpacity
                    style={[styles.interestBtn, (live?.interestedBuyerIds || []).includes(user.uid) && styles.interestBtnOn]}
                    disabled={savingInterest || !live?.sellerId || (live?.interestedBuyerIds || []).includes(user.uid)}
                    onPress={async () => {
                      if (!ad.vehicleId || savingInterest) return;
                      if ((live?.interestedBuyerIds || []).includes(user.uid)) return;
                      const sellerId = live?.sellerId;
                      if (!sellerId) {
                        setInterestError("This listing is missing a dealership.");
                        return;
                      }
                      setSavingInterest(true);
                      setInterestError("");
                      try {
                        await markBuyerVehicleInterest({
                          vehicleId: ad.vehicleId,
                          buyerId: user.uid,
                          title: title,
                          photo: live?.photo || ad.photo,
                          sellerId,
                          dealershipId: live?.dealershipId,
                        });
                        setLive((prev) =>
                          prev
                            ? { ...prev, interestedBuyerIds: [...new Set([...(prev.interestedBuyerIds || []), user.uid])] }
                            : prev
                        );
                      } catch {
                        setInterestError("Couldn’t save your interest. Try again.");
                      } finally {
                        setSavingInterest(false);
                      }
                    }}
                  >
                    {savingInterest ? (
                      <ActivityIndicator color={(live?.interestedBuyerIds || []).includes(user.uid) ? colors.brandInk : colors.onBrand} />
                    ) : (
                      <Text
                        style={[
                          styles.interestText,
                          (live?.interestedBuyerIds || []).includes(user.uid) && styles.interestTextOn,
                        ]}
                      >
                        {(live?.interestedBuyerIds || []).includes(user.uid) ? "Interest sent" : "I’m Interested"}
                      </Text>
                    )}
                  </TouchableOpacity>
                  {interestError ? <Text style={styles.interestError}>{interestError}</Text> : null}
                </>
              ) : null}
            </View>
          </ScrollView>
        </Animated.View>
      </View>
      <ImageLightbox
        uris={lightbox == null ? null : photos}
        index={lightbox ?? 0}
        onClose={() => setLightbox(null)}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, justifyContent: "flex-end" },
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(6,16,42,0.55)" },
  scrimHit: { ...StyleSheet.absoluteFillObject },
  sheet: {
    zIndex: 2,
    maxHeight: "92%",
    backgroundColor: colors.background,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    overflow: "hidden",
  },
  head: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  kicker: {
    color: colors.textMuted,
    fontFamily: fonts.semibold,
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  close: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.wash,
    alignItems: "center",
    justifyContent: "center",
  },
  hero: { height: 240, backgroundColor: colors.wash },
  dots: { flexDirection: "row", justifyContent: "center", gap: 6, marginTop: 10 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.washStrong },
  dotOn: { backgroundColor: colors.brand },
  body: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 },
  price: { color: colors.text, fontFamily: fonts.display, fontSize: 28 },
  title: { color: colors.text, fontFamily: fonts.displaySemi, fontSize: 20, marginTop: 4 },
  facts: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 16 },
  fact: {
    backgroundColor: colors.surface,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minWidth: "47%",
    flexGrow: 1,
    borderWidth: 1,
    borderColor: colors.washStrong,
  },
  factLabel: { color: colors.textMuted, fontFamily: fonts.semibold, fontSize: 11, textTransform: "uppercase" },
  factValue: { color: colors.text, fontFamily: fonts.semibold, fontSize: 15, marginTop: 3 },
  seller: {
    marginTop: 16,
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.washStrong,
  },
  sellerName: { color: colors.brand, fontFamily: fonts.semibold, fontSize: 16, marginTop: 4 },
  moreBtn: { alignSelf: "flex-start", marginTop: 12, paddingVertical: 6 },
  moreText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.brand },
  interestBtn: {
    marginTop: 16,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.brand,
    alignItems: "center",
    justifyContent: "center",
  },
  interestBtnOn: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.brand },
  interestText: { color: colors.onBrand, fontFamily: fonts.semibold, fontSize: 16 },
  interestTextOn: { color: colors.brandInk },
  interestError: {
    marginTop: 8,
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.red,
    textAlign: "center",
  },
});
