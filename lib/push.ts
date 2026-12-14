import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "@/lib/notifications";
import { AppState, NativeModules, Platform } from "react-native";
import { reportError } from "@/lib/errors";
import { db } from "@/lib/firebase";
import { deleteField, doc, getDoc, getDocFromServer, setDoc } from "firebase/firestore";

let viewingConversationId: string | null = null;
let notificationUid: string | null = null;
const mutedConversationIds = new Set<string>();
const optimisticMutedIds = new Set<string>();

export function setNotificationUser(uid: string | null) {
  notificationUid = uid;
  if (!uid) {
    mutedConversationIds.clear();
    optimisticMutedIds.clear();
  }
}

export function setMutedConversations(ids: string[]) {
  mutedConversationIds.clear();
  ids.forEach((id) => {
    mutedConversationIds.add(id);
    optimisticMutedIds.delete(id);
  });
  optimisticMutedIds.forEach((id) => mutedConversationIds.add(id));
}

export function rememberMutedConversation(id: string) {
  optimisticMutedIds.add(id);
  mutedConversationIds.add(id);
}

export function forgetMutedConversation(id: string) {
  optimisticMutedIds.delete(id);
  mutedConversationIds.delete(id);
}

export function isConversationMuted(id: string) {
  return mutedConversationIds.has(id);
}

export async function dismissConversationNotifications(conversationId: string) {
  if (Platform.OS === "web") return;
  try {
    const presented = await Notifications.getPresentedNotificationsAsync();
    await Promise.all(
      presented
        .filter((item) => String(item.request.content.data?.conversationId || "") === conversationId)
        .map((item) => Notifications.dismissNotificationAsync(item.request.identifier))
    );
  } catch {
    // Clearing a banner should not block muting the chat.
  }
}

export function setViewingConversation(id: string | null) {
  viewingConversationId = id;
}

if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async (notification) => {
      const data = notification.request.content.data ?? {};
      const type = String(data.type || "");
      const isCall = type === "incoming-call";
      const isMessage = type === "message";
      const local = String(data.local || "") === "1";
      const conversationId = String(data.conversationId || "");
      const viewing = isMessage && conversationId === viewingConversationId;
      let muted = isMessage && !!conversationId && mutedConversationIds.has(conversationId);
      if (isMessage && conversationId && notificationUid && !muted) {
        try {
          const snap = await getDocFromServer(doc(db, "conversations", conversationId));
          muted = recipientMuted(snap.data(), notificationUid);
          if (muted) mutedConversationIds.add(conversationId);
        } catch {
          // Keep the in-memory result when the server read fails.
        }
      }
      const foreground = AppState.currentState === "active";
      const show = !muted && !viewing && (isCall || !isMessage || !foreground || local);
      return {
        shouldShowBanner: show,
        shouldShowList: show,
        shouldPlaySound: show,
        shouldSetBadge: show,
      };
    },
  });
}

export async function presentLocalMessage(opts: { title: string; body: string; conversationId: string }) {
  if (Platform.OS === "web" || AppState.currentState !== "active") return;
  if (viewingConversationId === opts.conversationId || mutedConversationIds.has(opts.conversationId)) return;
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: opts.title,
        body: opts.body,
        sound: "default",
        data: { type: "message", conversationId: opts.conversationId, local: "1" },
      },
      trigger: null,
    });
  } catch {
    // A missing notification permission should not block the chat.
  }
}

function voipApnsEnv() {
  const devClient = !!(NativeModules.EXDevMenu || NativeModules.EXDevLauncher);
  if (devClient || __DEV__) return "sandbox";
  return "production";
}

function voipBundleId() {
  return Constants.expoConfig?.ios?.bundleIdentifier || "com.autoquest.autobuyer";
}

function cleanToken(token: string) {
  return String(token || "").replace(/[<>\s]/g, "").toLowerCase();
}

let voipRegisteredFor: string | null = null;
let lastDevicePushToken = "";

export async function registerVoipToken(uid: string, devicePushToken?: string) {
  if (devicePushToken) lastDevicePushToken = devicePushToken;
  if (Platform.OS !== "ios" || !NativeModules.RNVoipPushNotificationManager) {
    return;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const VoipPushNotification = require("react-native-voip-push-notification").default;
    if (voipRegisteredFor !== uid) {
      voipRegisteredFor = uid;
      VoipPushNotification.addEventListener("register", async (token: string) => {
        const voipPushToken = cleanToken(token);
        const regular = lastDevicePushToken ? cleanToken(lastDevicePushToken) : "";
        if (!voipPushToken || (regular && voipPushToken === regular)) {
          console.warn("[Carloop] PushKit did not return a distinct VoIP token. Native rebuild required.");
          await setDoc(doc(db, "users", uid), { voipPushToken: deleteField(), updatedAt: new Date().toISOString() }, { merge: true });
          return;
        }
        await setDoc(
          doc(db, "users", uid),
          {
            voipPushToken,
            voipBundleId: voipBundleId(),
            voipTopic: `${voipBundleId()}.voip`,
            voipApnsEnv: voipApnsEnv(),
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
      });
      VoipPushNotification.addEventListener("notification", (notification: Record<string, unknown>) => {
        const data = (notification?.data as Record<string, unknown> | undefined) ?? notification;
        const uuid = String(data?.uuid || data?.nativeUuid || "");
        const callId = String(data?.callId || uuid);
        const name = String(data?.callerName || "Dealer");
        void (async () => {
          if (callId) {
            await Notifications.scheduleNotificationAsync({
              content: {
                title: `${name} is calling you`,
                body: "Open Carloop to accept or decline.",
                data: { type: "incoming-call", callId, callerName: name, nativeUuid: uuid },
                sound: "default",
              },
              trigger: null,
            });
          }
          if (uuid) VoipPushNotification.onVoipNotificationCompleted(uuid);
        })();
      });
    }
    VoipPushNotification.registerVoipToken();
  } catch (error) {
    reportError("Registering VoIP token", error, { alert: false });
  }
}

export async function registerPushToken(uid: string) {
  if (Platform.OS === "web") {
    return null;
  }
  try {
    if (!Device.isDevice) {
      console.warn("[Carloop] Push tokens need a physical device for native calling.");
      return null;
    }
    const existing = await Notifications.getPermissionsAsync();
    let status = existing.status;
    if (status !== "granted") {
      const asked = await Notifications.requestPermissionsAsync();
      status = asked.status;
    }
    if (status !== "granted") {
      console.warn("[Carloop] Notification permission not granted — incoming calls won't wake the device.");
      return null;
    }

    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("messages", {
        name: "Messages",
        importance: Notifications.AndroidImportance.HIGH,
        sound: "default",
        vibrationPattern: [0, 180, 80, 180],
      });
      await Notifications.setNotificationChannelAsync("incoming-calls", {
        name: "Incoming calls",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        bypassDnd: true,
        sound: "default",
        enableVibrate: true,
      });
    }

    const projectId =
      Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    let devicePushToken: string | undefined;
    try {
      devicePushToken = (await Notifications.getDevicePushTokenAsync()).data as string;
    } catch {
      devicePushToken = undefined;
    }
    await setDoc(
      doc(db, "users", uid),
      {
        expoPushToken: token,
        devicePushToken: devicePushToken ?? null,
        pushPlatform: Platform.OS,
        voipPushToken: deleteField(),
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
    return token;
  } catch (error) {
    reportError("Registering push token", error, { alert: false });
    return null;
  }
}

async function sendExpoCallPush(opts: {
  token: string;
  callerName: string;
  callId: string;
  nativeUuid?: string;
  visible: boolean;
}) {
  const payload: Record<string, unknown> = {
    to: opts.token,
    sound: opts.visible ? "default" : null,
    channelId: "incoming-calls",
    priority: "high",
    interruptionLevel: "time-sensitive",
    _contentAvailable: true,
    data: {
      type: "incoming-call",
      callId: opts.callId,
      callerName: opts.callerName,
      nativeUuid: opts.nativeUuid ?? "",
      uuid: opts.nativeUuid ?? "",
    },
  };
  if (opts.visible) {
    payload.title = `${opts.callerName} is calling you`;
    payload.body = "Open Carloop to accept or decline.";
    payload.categoryId = "incoming-call";
  }
  const res = await fetch("https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Accept-encoding": "gzip, deflate",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const body = await res.text();
    console.error("[Carloop] Expo push failed", res.status, body);
  }
}

export async function sendIncomingCallPush(opts: {
  token?: string;
  voipToken?: string;
  devicePushToken?: string;
  pushPlatform?: string;
  calleeId?: string;
  callerName: string;
  callId: string;
  nativeUuid?: string;
}) {
  if (!opts.token && !opts.voipToken && !opts.devicePushToken && !opts.calleeId) {
    console.warn("[Carloop] Callee has no push token; call will only ring if their app is open.");
    return;
  }
  try {
    if (opts.token) {
      await sendExpoCallPush({
        token: opts.token,
        callerName: opts.callerName,
        callId: opts.callId,
        nativeUuid: opts.nativeUuid,
        visible: true,
      });
    }
  } catch (error) {
    reportError("Sending call push", error, { alert: false });
  }
}

function muteExpiry(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (value && typeof value === "object" && "toMillis" in value && typeof value.toMillis === "function") {
    const ms = value.toMillis();
    return typeof ms === "number" ? ms : null;
  }
  return null;
}

export function recipientMuted(data: Record<string, unknown> | undefined, uid: string) {
  const muted = data?.muted;
  if (!muted || typeof muted !== "object") return false;
  const state = (muted as Record<string, { expiresAt?: unknown }>)[uid];
  if (!state) return false;
  const expiresAt = muteExpiry(state.expiresAt);
  return expiresAt == null || expiresAt > Date.now();
}

function shownName(data: Record<string, unknown> | undefined) {
  const raw = String(data?.name || data?.displayName || "Carloop").trim();
  const role = String(data?.role || data?.accountType || "");
  if (role === "seller") return raw || "Salesperson";
  const parts = raw.split(/\s+/).filter(Boolean);
  if (parts.length < 2) return parts[0] || "Buyer";
  return `${parts[0]} ${parts[parts.length - 1].replace(/\./g, "").slice(0, 1)}.`;
}

async function deliverNotice(opts: {
  token: string;
  title: string;
  body: string;
  data: Record<string, string>;
}) {
  const res = await fetch("https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Accept-encoding": "gzip, deflate",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      to: opts.token,
      title: opts.title,
      body: opts.body,
      sound: "default",
      channelId: "messages",
      priority: "high",
      data: opts.data,
    }),
  });
  if (!res.ok) {
    console.error("[Carloop] Message push failed", res.status);
  }
}

export function notifyChat(opts: {
  senderId: string;
  users: string[];
  conversationId: string;
  body: string;
}) {
  const otherId = opts.users.find((id) => id !== opts.senderId);
  if (!otherId) return;
  void (async () => {
    const [senderSnap, otherSnap] = await Promise.all([
      getDoc(doc(db, "users", opts.senderId)),
      getDoc(doc(db, "users", otherId)),
    ]);
    let conversation: Record<string, unknown> | undefined;
    try {
      conversation = (await getDocFromServer(doc(db, "conversations", opts.conversationId))).data();
    } catch (error) {
      console.warn("[Carloop] Skipping chat push; mute state could not be read", error);
      return;
    }
    if (recipientMuted(conversation, otherId)) return;
    const token = otherSnap.data()?.expoPushToken;
    if (typeof token !== "string" || !token) return;
    await deliverNotice({
      token,
      title: shownName(senderSnap.data()),
      body: opts.body.slice(0, 140),
      data: { type: "message", conversationId: opts.conversationId },
    });
  })().catch((error) => {
    console.warn("[Carloop] Could not notify chat", error);
  });
}

export function notifySellerInterest(opts: { sellerId: string; buyerId: string; title: string }) {
  if (!opts.sellerId || opts.sellerId === opts.buyerId) return;
  void (async () => {
    const [sellerSnap, buyerSnap] = await Promise.all([
      getDoc(doc(db, "users", opts.sellerId)),
      getDoc(doc(db, "users", opts.buyerId)),
    ]);
    const token = sellerSnap.data()?.expoPushToken;
    if (typeof token !== "string" || !token) return;
    await deliverNotice({
      token,
      title: shownName(buyerSnap.data()),
      body: `Showed interest in ${opts.title}`,
      data: { type: "interest", buyerId: opts.buyerId },
    });
  })().catch((error) => {
    console.warn("[Carloop] Could not notify interest", error);
  });
}
