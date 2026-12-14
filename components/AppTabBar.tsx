import { colors, fonts } from "@/constants/theme";
import { useChat } from "@/lib/chat";
import { setTourRect } from "@/lib/homeTour";
import { Ionicons } from "@expo/vector-icons";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import * as Haptics from "expo-haptics";
import { useRef } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const ICONS: Record<string, { active: keyof typeof Ionicons.glyphMap; idle: keyof typeof Ionicons.glyphMap }> = {
  home: { active: "home", idle: "home-outline" },
  messages: { active: "file-tray", idle: "file-tray-outline" },
  profile: { active: "person", idle: "person-outline" },
};

const LABELS: Record<string, string> = {
  home: "Home",
  messages: "Inbox",
  profile: "Profile",
};

export const TAB_BAR_HEIGHT = 110;

export function AppTabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { inboxUnread } = useChat();
  const tabRefs = useRef<Record<string, View | null>>({});

  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      <View style={styles.bar}>
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const icons = ICONS[route.name] ?? ICONS.home;
          const color = focused ? colors.onBrand : colors.tabInactive;

          return (
            <View
              key={route.key}
              style={styles.slot}
              collapsable={false}
              ref={(node) => {
                tabRefs.current[route.name] = node;
              }}
              onLayout={() => {
                tabRefs.current[route.name]?.measureInWindow((x, y, width, height) => {
                  if (width > 0 && height > 0) setTourRect(route.name, { x, y, width, height });
                });
              }}
            >
            <TouchableOpacity
              style={[styles.tab, focused && styles.tabActive]}
              activeOpacity={0.85}
              onPress={() => {
                const event = navigation.emit({
                  type: "tabPress",
                  target: route.key,
                  canPreventDefault: true,
                });

                if (!focused && !event.defaultPrevented) {
                  Haptics.selectionAsync();
                  navigation.navigate(route.name);
                }
              }}
            >
              <View>
                <Ionicons name={focused ? icons.active : icons.idle} size={22} color={color} />
                {route.name === "messages" && inboxUnread ? (
                  <View style={[styles.unread, focused && styles.unreadOn]} />
                ) : null}
              </View>
              <Text style={[styles.label, { color, fontFamily: focused ? fonts.semibold : fonts.regular }]}>
                {LABELS[route.name] ?? route.name}
              </Text>
            </TouchableOpacity>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 20,
    backgroundColor: "transparent",
  },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: 28,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: colors.washStrong,
    boxShadow: "0px 12px 20px rgba(10, 27, 74, 0.10)",
    elevation: 10,
  },
  slot: {
    flex: 1,
  },
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 8,
    borderRadius: 20,
  },
  tabActive: {
    backgroundColor: colors.brand,
  },
  label: {
    fontSize: 11,
  },
  unread: {
    position: "absolute",
    top: -2,
    right: -6,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: colors.brand,
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
  unreadOn: {
    backgroundColor: "#FFFFFF",
    borderColor: colors.brand,
  },
});
