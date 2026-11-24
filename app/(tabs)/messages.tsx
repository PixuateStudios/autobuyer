import { TAB_BAR_HEIGHT } from "@/components/AppTabBar";
import { GuestBanner } from "@/components/GuestBanner";
import { ScreenHeader, TabHeaderFrame } from "@/components/ScreenHeader";
import { colors, fonts } from "@/constants/theme";
import { useAuth } from "@/lib/auth";
import {
  conversationPreview,
  isMuted,
  muteFor,
  mutedHasUnseen,
  useChat,
  type Conversation,
} from "@/lib/chat";
import { GUEST_UID, promptCreateAccount } from "@/lib/guest";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useMemo, useRef, useState } from "react";
import { Alert, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { GestureHandlerRootView, ScrollView } from "react-native-gesture-handler";
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from "react-native-gesture-handler/ReanimatedSwipeable";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const AVATAR_COLORS = ["#0060F8", "#0A1B4A", "#0F766E", "#F87000", "#1D4ED8", "#0369A1"];

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "D";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function avatarColor(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

function replyPreview(conv: Conversation, convKey: string | null) {
  return conversationPreview(conv, convKey);
}

function chatTime(ms?: number) {
  if (!ms) return "";
  const date = new Date(ms);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  const days = Math.round((now.getTime() - date.getTime()) / 86400000);
  if (days > 0 && days < 7) return date.toLocaleDateString(undefined, { weekday: "short" });
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function remainingLabel(expiresAt: number) {
  const ms = Math.max(0, expiresAt - Date.now());
  const hours = Math.ceil(ms / (1000 * 60 * 60));
  if (hours <= 1) return "Deletes in 1h";
  return `Deletes in ${hours}h`;
}

function InboxRow({
  name,
  photo,
  unseen,
  time,
  preview,
  muted,
  showDivider,
  onOpen,
  onMute,
  onDelete,
  onWillOpen,
}: {
  name: string;
  photo: string;
  unseen: boolean;
  time: string;
  preview: string;
  muted: boolean;
  showDivider: boolean;
  onOpen: () => void;
  onMute: () => void;
  onDelete: () => void;
  onWillOpen: (row: SwipeableMethods) => void;
}) {
  const swipeRef = useRef<SwipeableMethods>(null);

  return (
    <ReanimatedSwipeable
      ref={swipeRef}
      friction={2}
      overshootRight={false}
      rightThreshold={36}
      onSwipeableWillOpen={() => {
        if (swipeRef.current) onWillOpen(swipeRef.current);
      }}
      renderRightActions={() => (
        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.action, styles.muteAction]}
            activeOpacity={0.85}
            onPress={() => {
              swipeRef.current?.close();
              onMute();
            }}
          >
            <Ionicons name={muted ? "notifications-outline" : "notifications-off-outline"} size={18} color="#fff" />
            <Text style={styles.actionLabel}>{muted ? "Unmute" : "Mute"}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.action, styles.deleteAction]}
            activeOpacity={0.85}
            onPress={() => {
              swipeRef.current?.close();
              onDelete();
            }}
          >
            <Ionicons name="trash-outline" size={18} color="#fff" />
            <Text style={styles.actionLabel}>Delete</Text>
          </TouchableOpacity>
        </View>
      )}
      containerStyle={styles.swipe}
      childrenContainerStyle={styles.swipeFront}
    >
      <TouchableOpacity style={styles.row} activeOpacity={0.7} onPress={onOpen}>
        {photo ? (
          <Image source={{ uri: photo }} style={styles.avatar} contentFit="cover" />
        ) : (
          <View style={[styles.avatar, { backgroundColor: avatarColor(name) }]}>
            <Text style={styles.avatarLetters}>{initials(name)}</Text>
          </View>
        )}
        <View style={[styles.main, showDivider && styles.divider]}>
          <View style={styles.top}>
            <Text style={[styles.name, unseen && styles.nameUnread]} numberOfLines={1}>
              {name}
            </Text>
            <Text style={[styles.time, unseen && styles.timeUnread]}>{time}</Text>
          </View>
          <View style={styles.bottom}>
            <Text style={[styles.preview, unseen && styles.previewUnread]} numberOfLines={2}>
              {preview}
            </Text>
            {unseen ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>1</Text>
              </View>
            ) : null}
          </View>
        </View>
      </TouchableOpacity>
    </ReanimatedSwipeable>
  );
}

export default function MessagesScreen() {
  const insets = useSafeAreaInsets();
  const { user, guest } = useAuth();
  const { conversations, convKeyFor, loading, otherName, otherPhoto, muteConversation, unmuteConversation, deleteConversation } =
    useChat();
  const openSwipe = useRef<SwipeableMethods | null>(null);
  const myUid = user?.uid ?? (guest ? GUEST_UID : "");
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<"chats" | "muted">("chats");

  const chats = useMemo(
    () => conversations.filter((conv) => myUid && !isMuted(conv, myUid)),
    [conversations, myUid]
  );
  const muted = useMemo(
    () => conversations.filter((conv) => myUid && isMuted(conv, myUid)),
    [conversations, myUid]
  );
  const mutedDot = muted.some((conv) => mutedHasUnseen(conv, myUid));

  const source = tab === "chats" ? chats : muted;
  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return source.filter((conv) => {
      if (!needle) return true;
      const name = myUid ? otherName(conv, myUid) : "";
      return name.toLowerCase().includes(needle) || (conv.lastPreview ?? "").toLowerCase().includes(needle);
    });
  }, [myUid, otherName, query, source]);

  return (
    <GestureHandlerRootView style={styles.screen}>
      <TabHeaderFrame>
        <ScreenHeader title="Inbox" />
      </TabHeaderFrame>

      <View style={styles.tabs}>
        <TouchableOpacity style={[styles.tab, tab === "chats" && styles.tabOn]} onPress={() => setTab("chats")}>
          <Text style={[styles.tabLabel, tab === "chats" && styles.tabLabelOn]}>Chats</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.tab, tab === "muted" && styles.tabOn]} onPress={() => setTab("muted")}>
          <View style={styles.tabInner}>
            <Text style={[styles.tabLabel, tab === "muted" && styles.tabLabelOn]}>Muted</Text>
            {mutedDot ? <View style={styles.dot} /> : null}
          </View>
        </TouchableOpacity>
      </View>

      <View style={styles.searchWrap}>
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput
          style={styles.search}
          value={query}
          onChangeText={setQuery}
          placeholder="Search"
          placeholderTextColor={colors.textMuted}
          autoCorrect={false}
          autoCapitalize="none"
        />
      </View>

      <GuestBanner />

      <ScrollView
        contentContainerStyle={{ paddingBottom: TAB_BAR_HEIGHT + insets.bottom }}
        keyboardShouldPersistTaps="handled"
      >
        {!source.length ? (
          <View style={styles.empty}>
            <View style={styles.iconWrap}>
              <Ionicons name={tab === "muted" ? "notifications-off-outline" : "chatbubbles-outline"} size={28} color={colors.brandInk} />
            </View>
            <Text style={styles.emptyTitle}>
              {loading ? "Checking for replies…" : tab === "muted" ? "No muted chats" : "No chats yet"}
            </Text>
            <Text style={styles.emptyCopy}>
              {tab === "muted"
                ? "Muted conversations sit here for 24 hours, then the connection is deleted."
                : "When a salesman replies, the conversation shows up here."}
            </Text>
          </View>
        ) : !rows.length ? (
          <Text style={styles.noMatch}>No chats match “{query.trim()}”.</Text>
        ) : (
          rows.map((conv, index) => {
            const name = myUid ? otherName(conv, myUid) : "Dealership";
            const photo = myUid ? otherPhoto(conv, myUid) : "";
            const mute = myUid ? muteFor(conv, myUid) : null;
            const unseen = tab === "muted" ? mutedHasUnseen(conv, myUid) : guest && tab === "chats" && index === 0;
            const rowMuted = tab === "muted";
            return (
              <InboxRow
                key={conv.id}
                name={name}
                photo={photo}
                unseen={unseen}
                muted={rowMuted}
                showDivider={index < rows.length - 1}
                time={rowMuted && mute ? remainingLabel(mute.expiresAt) : chatTime(conv.lastMessageAt?.toMillis?.())}
                preview={replyPreview(conv, convKeyFor(conv))}
                onOpen={() => router.push({ pathname: "/chat/[id]", params: { id: conv.id } })}
                onWillOpen={(row) => {
                  if (openSwipe.current && openSwipe.current !== row) openSwipe.current.close();
                  openSwipe.current = row;
                }}
                onMute={() => {
                  if (guest || !user) {
                    promptCreateAccount("Create an account to mute dealerships.");
                    return;
                  }
                  if (rowMuted) void unmuteConversation(conv.id);
                  else void muteConversation(conv.id);
                }}
                onDelete={() => {
                  if (guest || !user) {
                    promptCreateAccount("Create an account to delete a chat.");
                    return;
                  }
                  Alert.alert("Delete this chat?", `${name} will be removed and this connection ends.`, [
                    { text: "Cancel", style: "cancel" },
                    { text: "Delete", style: "destructive", onPress: () => void deleteConversation(conv.id) },
                  ]);
                }}
              />
            );
          })
        )}
      </ScrollView>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  tabs: {
    flexDirection: "row",
    marginHorizontal: 16,
    marginTop: 4,
    backgroundColor: colors.background,
    borderRadius: 12,
    padding: 4,
  },
  tab: {
    flex: 1,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  tabOn: {
    backgroundColor: colors.surface,
  },
  tabInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  tabLabel: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: colors.textMuted,
  },
  tabLabelOn: {
    color: colors.text,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.brand,
  },
  searchWrap: {
    marginHorizontal: 16,
    marginTop: 10,
    marginBottom: 10,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.background,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    gap: 8,
  },
  search: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 16,
    color: colors.text,
    paddingVertical: 0,
  },
  empty: {
    marginTop: 48,
    alignItems: "center",
    paddingHorizontal: 32,
  },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.wash,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  emptyTitle: {
    fontFamily: fonts.displaySemi,
    fontSize: 20,
    color: colors.text,
    textAlign: "center",
  },
  emptyCopy: {
    marginTop: 8,
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 21,
    color: colors.textSecondary,
    textAlign: "center",
  },
  noMatch: {
    marginTop: 28,
    textAlign: "center",
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.textMuted,
  },
  swipe: {
    overflow: "hidden",
    backgroundColor: colors.surface,
  },
  swipeFront: {
    backgroundColor: colors.surface,
  },
  actions: {
    width: 168,
    flexDirection: "row",
  },
  action: {
    width: 84,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  muteAction: {
    backgroundColor: colors.brandInk,
  },
  deleteAction: {
    backgroundColor: colors.red,
  },
  actionLabel: {
    color: "#fff",
    fontFamily: fonts.semibold,
    fontSize: 12,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 16,
    minHeight: 76,
    backgroundColor: colors.surface,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    backgroundColor: colors.wash,
  },
  avatarLetters: {
    fontFamily: fonts.semibold,
    fontSize: 18,
    color: "#FFFFFF",
  },
  main: {
    flex: 1,
    minWidth: 0,
    marginLeft: 14,
    paddingRight: 16,
    paddingVertical: 14,
    justifyContent: "center",
  },
  divider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  top: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 10,
  },
  name: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 17,
    color: colors.text,
  },
  nameUnread: {
    fontFamily: fonts.semibold,
  },
  time: {
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.textMuted,
  },
  timeUnread: {
    color: colors.brand,
    fontFamily: fonts.semibold,
  },
  bottom: {
    marginTop: 3,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  preview: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 19,
    color: colors.textMuted,
  },
  previewUnread: {
    color: colors.textSecondary,
    fontFamily: fonts.semibold,
  },
  badge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: colors.brand,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: {
    fontFamily: fonts.semibold,
    fontSize: 11,
    color: colors.onBrand,
  },
});
