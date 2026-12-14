import { colors, fonts } from "@/constants/theme";
import { promptCreateAccount } from "@/lib/guest";
import {
  hasDiscoverableLocation,
  interestMeta,
  interestTitle,
  isProfileLive,
  isUnderConnectionCap,
  profileChips,
} from "@/lib/buyer";
import { useAuth } from "@/lib/auth";
import { useBuyer } from "@/lib/buyerProfile";
import { homeTourSnapshot, registerTourRemeasure, setTourRect, subscribeHomeTour } from "@/lib/homeTour";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from "react-native";

export function ProfilePulse() {
  const { height } = useWindowDimensions();
  const { guest } = useAuth();
  const { profile, activeConnectionCount } = useBuyer();
  const live = isProfileLive(profile, activeConnectionCount);
  const paused = profile.acceptingChats === false;
  const hasPlace = hasDiscoverableLocation(profile);
  const place = profile.location.trim();
  const bio = profile.bio.trim();
  const canFold = profile.interests.length > 0 && !!bio;
  const [expanded, setExpanded] = useState(!canFold);
  const interests = profile.interests.slice(0, 3);
  const extraInterests = Math.max(0, profile.interests.length - interests.length);
  const filters = profileChips(profile);
  const [chipRowWidth, setChipRowWidth] = useState(0);
  const [chipWidths, setChipWidths] = useState<Record<string, number>>({});
  const [plusWidth, setPlusWidth] = useState(48);
  const chipGap = 6;
  const chipsReady = chipRowWidth > 0 && filters.every((item) => chipWidths[item.key]);
  let shownFilters = filters;
  let hiddenFilters = 0;
  if (chipsReady) {
    let used = 0;
    let count = 0;
    for (let index = 0; index < filters.length; index += 1) {
      const width = chipWidths[filters[index].key];
      const gapBefore = count > 0 ? chipGap : 0;
      const moreAfter = filters.length - (index + 1);
      const tail = moreAfter > 0 ? chipGap + plusWidth : 0;
      if (count > 0 && used + gapBefore + width + tail > chipRowWidth) break;
      used += gapBefore + width;
      count += 1;
    }
    shownFilters = filters.slice(0, count);
    hiddenFilters = filters.length - count;
  }

  const statusLine = live
    ? place
      ? `Dealers near ${place} can see you.`
      : "Dealers nearby can see you."
    : paused
      ? "New chats are paused."
      : !hasPlace
        ? "Add a location and dealers can find you."
        : !isUnderConnectionCap(profile, activeConnectionCount)
          ? "You are at your chat limit."
          : "You are not visible to new chats.";

  const couldFold = useRef(canFold);
  const touring = useSyncExternalStore(subscribeHomeTour, () => homeTourSnapshot().tour != null, () => false);
  const rowRefs = useRef<Record<string, View | null>>({});
  const measureRow = (name: string) => {
    rowRefs.current[name]?.measureInWindow((x, y, width, height) => {
      if (width > 0 && height > 0) setTourRect(name, { x, y, width, height });
    });
  };
  useEffect(() => {
    registerTourRemeasure(() => {
      measureRow("location");
      measureRow("interest");
      measureRow("bio");
    });
    return () => registerTourRemeasure(null);
  }, []);
  useEffect(() => {
    if (!canFold) setExpanded(true);
    else if (!couldFold.current) setExpanded(false);
    couldFold.current = canFold;
  }, [canFold]);

  const open = (href: "/profile-edit" | "/interest-edit") => {
    if (guest) {
      promptCreateAccount("Create an account to finish your profile.");
      return;
    }
    router.push(href);
  };

  if (canFold && !expanded && !touring) {
    return (
      <View style={styles.card}>
        <TouchableOpacity
          style={[styles.status, live ? styles.statusOn : styles.statusOff]}
          activeOpacity={0.85}
          onPress={() => setExpanded(true)}
        >
          <View style={styles.statusTop}>
            <View style={[styles.dot, live ? styles.dotOn : styles.dotOff]} />
            <Text style={[styles.statusTitle, live ? styles.statusTitleOn : styles.statusTitleOff]}>
              {live ? "Live" : "Not live"}
            </Text>
            <View style={styles.foldBtn}>
              <Ionicons name="chevron-down" size={18} color={live ? "#166534" : colors.textMuted} />
            </View>
          </View>
        </TouchableOpacity>
        <TouchableOpacity style={styles.placeRowCompact} activeOpacity={0.75} onPress={() => setExpanded(true)}>
          <Ionicons name="location-outline" size={16} color={hasPlace ? colors.brand : colors.textMuted} />
          <Text style={hasPlace ? styles.place : styles.missing} numberOfLines={1}>
            {place || "No location yet"}
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={[styles.card, { minHeight: canFold ? undefined : Math.round(height * 0.46) }]}>
      <View style={[styles.status, live ? styles.statusOn : styles.statusOff]}>
        <View style={styles.statusTop}>
          <View style={[styles.dot, live ? styles.dotOn : styles.dotOff]} />
          <Text style={[styles.statusTitle, live ? styles.statusTitleOn : styles.statusTitleOff]}>
            {live ? "Live" : "Not live"}
          </Text>
          {canFold ? (
            <TouchableOpacity style={styles.foldBtn} hitSlop={8} onPress={() => setExpanded(false)}>
              <Ionicons name="chevron-up" size={18} color={live ? "#166534" : colors.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>
        <Text style={[styles.statusLine, live ? styles.statusLineOn : styles.statusLineOff]}>{statusLine}</Text>
        {!live && !hasPlace ? (
          <TouchableOpacity style={styles.locationBtn} activeOpacity={0.85} onPress={() => open("/profile-edit")}>
            <Ionicons name="location" size={14} color={colors.onBrand} />
            <Text style={styles.locationBtnText}>Add location</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={styles.body}>
        <View
          ref={(node) => {
            rowRefs.current.location = node;
          }}
          collapsable={false}
          onLayout={() => measureRow("location")}
        >
          <TouchableOpacity style={styles.placeRow} activeOpacity={0.75} onPress={() => open("/profile-edit")}>
            <Ionicons name="location-outline" size={16} color={hasPlace ? colors.brand : colors.textMuted} />
            <Text style={hasPlace ? styles.place : styles.missing} numberOfLines={1}>
              {place || "No location yet"}
            </Text>
          </TouchableOpacity>
        </View>

        <View
          ref={(node) => {
            rowRefs.current.interest = node;
          }}
          collapsable={false}
          style={styles.section}
          onLayout={() => measureRow("interest")}
        >
          <Text style={styles.kicker}>Looking for</Text>
          {interests.length ? (
            <>
              <View style={styles.interestGrid}>
                {interests.map((interest) => {
                  const meta = interestMeta(interest);
                  return (
                    <TouchableOpacity
                      key={interest.id}
                      style={styles.interest}
                      activeOpacity={0.75}
                      onPress={() => {
                        if (guest) {
                          promptCreateAccount("Create an account to edit this interest.");
                          return;
                        }
                        router.push({ pathname: "/interest-edit", params: { id: interest.id } });
                      }}
                    >
                      <Text style={styles.interestTitle} numberOfLines={1}>
                        {interestTitle(interest) || "Vehicle"}
                      </Text>
                      {meta ? (
                        <Text style={styles.interestMeta} numberOfLines={1}>
                          {meta}
                        </Text>
                      ) : (
                        <Text style={styles.interestMeta}>Any year</Text>
                      )}
                    </TouchableOpacity>
                  );
                })}
                {extraInterests ? (
                  <View style={styles.interestMore}>
                    <Text style={styles.interestMoreText}>+{extraInterests}</Text>
                  </View>
                ) : null}
              </View>
              <TouchableOpacity style={styles.emptyTile} activeOpacity={0.75} onPress={() => open("/interest-edit")}>
                <Ionicons name="car-sport-outline" size={16} color={colors.textMuted} />
                <Text style={styles.missing}>Add a vehicle interest</Text>
              </TouchableOpacity>
            </>
          ) : (
            <TouchableOpacity style={styles.emptyTile} activeOpacity={0.75} onPress={() => open("/interest-edit")}>
              <Ionicons name="car-sport-outline" size={16} color={colors.textMuted} />
              <Text style={styles.missing}>Add a vehicle interest</Text>
            </TouchableOpacity>
          )}
        </View>

        <View
          ref={(node) => {
            rowRefs.current.bio = node;
          }}
          collapsable={false}
          onLayout={() => measureRow("bio")}
        >
        <TouchableOpacity style={styles.section} activeOpacity={0.75} onPress={() => open("/profile-edit")}>
          <View style={styles.bioHead}>
            <Text style={styles.kicker}>Bio</Text>
            <Ionicons name="create-outline" size={14} color={colors.brand} />
          </View>
          <View style={bio ? undefined : styles.bioBox}>
            <Text style={bio ? styles.bio : styles.missing} numberOfLines={3}>
              {bio || "A short note helps a dealer recognize a fit."}
            </Text>
          </View>
        </TouchableOpacity>
        </View>

        {filters.length ? (
          <View style={styles.chips} onLayout={(event) => setChipRowWidth(Math.round(event.nativeEvent.layout.width))}>
            {(chipsReady ? shownFilters : filters).map((item) => (
              <View
                key={item.key}
                style={[styles.chip, hiddenFilters > 0 && styles.chipShrink]}
                onLayout={(event) => {
                  if (hiddenFilters > 0) return;
                  const width = Math.round(event.nativeEvent.layout.width);
                  setChipWidths((prev) => (prev[item.key] === width ? prev : { ...prev, [item.key]: width }));
                }}
              >
                {item.label ? (
                  <Text style={styles.chipLabel} numberOfLines={1}>
                    {item.label} ={" "}
                  </Text>
                ) : null}
                <Text style={styles.chipValue} numberOfLines={1}>
                  {item.value}
                </Text>
              </View>
            ))}
            {hiddenFilters > 0 ? (
              <TouchableOpacity
                style={styles.moreChip}
                activeOpacity={0.75}
                onPress={() => open("/profile-edit")}
                onLayout={(event) => {
                  const width = Math.round(event.nativeEvent.layout.width);
                  setPlusWidth((prev) => (prev === width ? prev : width));
                }}
              >
                <Text style={styles.moreChipText}>+{hiddenFilters}</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: 22,
    borderRadius: 22,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
  },
  status: {
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 16,
    gap: 6,
  },
  statusOn: {
    backgroundColor: "#E9F9EF",
  },
  statusOff: {
    backgroundColor: "#F4F6FB",
  },
  statusTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  foldBtn: {
    marginLeft: "auto",
  },
  placeRowCompact: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: colors.surface,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  dotOn: {
    backgroundColor: "#16A34A",
  },
  dotOff: {
    backgroundColor: "#A8B0C2",
  },
  statusTitle: {
    fontFamily: fonts.display,
    fontSize: 20,
    lineHeight: 24,
    letterSpacing: -0.3,
  },
  statusTitleOn: {
    color: "#166534",
  },
  statusTitleOff: {
    color: colors.textMuted,
  },
  statusLine: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
  },
  statusLineOn: {
    color: "#166534",
  },
  statusLineOff: {
    color: colors.textSecondary,
  },
  locationBtn: {
    marginTop: 8,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: colors.brand,
  },
  locationBtnText: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: colors.onBrand,
  },
  body: {
    flex: 1,
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 16,
    gap: 14,
    justifyContent: "space-between",
  },
  placeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  place: {
    flex: 1,
    fontFamily: fonts.semibold,
    fontSize: 15,
    color: colors.text,
  },
  section: {
    gap: 8,
  },
  kicker: {
    fontFamily: fonts.semibold,
    fontSize: 11,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: colors.textMuted,
  },
  interestGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  interest: {
    flexGrow: 1,
    flexBasis: "46%",
    backgroundColor: colors.background,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  interestTitle: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: colors.text,
  },
  interestMeta: {
    marginTop: 2,
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.textMuted,
  },
  interestMore: {
    minWidth: 52,
    borderRadius: 14,
    backgroundColor: colors.wash,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  interestMoreText: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: colors.brand,
  },
  emptyTile: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  bioHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  bioBox: {
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  bio: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 21,
    color: colors.textSecondary,
  },
  missing: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textMuted,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "nowrap",
    gap: 6,
    maxHeight: 32,
    overflow: "hidden",
  },
  chip: {
    maxWidth: "100%",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: colors.wash,
  },
  chipShrink: {
    flexShrink: 1,
  },
  moreChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: colors.wash,
  },
  moreChipText: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    color: colors.brand,
  },
  chipLabel: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.textSecondary,
  },
  chipValue: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    color: colors.brandInk,
  },
});
