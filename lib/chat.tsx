import { useAuth } from "@/lib/auth";
import { useBuyer } from "@/lib/buyerProfile";
import { GUEST_CONVERSATIONS, GUEST_UID } from "@/lib/guest";
import { conversationIdFor, decryptText, encryptText, loadOrCreateKeys, randomConvKey, unwrapKey, wrapKeyFor, type KeyPair, type WrappedKey } from "@/lib/crypto";
import { reportError } from "@/lib/errors";
import { db } from "@/lib/firebase";
import { releaseConversationOffer } from "@/lib/vehicles";
import {
  dismissConversationNotifications,
  forgetMutedConversation,
  isConversationMuted,
  notifyChat,
  presentLocalMessage,
  registerPushToken,
  rememberMutedConversation,
  setMutedConversations,
  setNotificationUser,
  setViewingConversation as setPushViewing,
} from "@/lib/push";
import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

export type PublicUser = {
  uid: string;
  email: string;
  displayName: string;
  publicKey: string;
  expoPushToken?: string;
  voipPushToken?: string;
  role?: string;
};

export type MuteState = {
  at: number;
  expiresAt: number;
  seenAt?: number;
};

export const MUTE_MS = 24 * 60 * 60 * 1000;

export type Conversation = {
  id: string;
  users: string[];
  names: Record<string, string>;
  wrappedKeys?: Record<string, WrappedKey>;
  lastMessageAt?: { toMillis?: () => number } | null;
  lastPreview?: string;
  lastPreviewNonce?: string;
  lastPreviewCipher?: string;
  latestOfferedVehicleId?: string;
  lastSenderId?: string;
  readAt?: Record<string, number>;
  muted?: Record<string, MuteState>;
};

const PLACEHOLDER_PREVIEWS = new Set(["Encrypted message", "Encrypted chat started"]);

export function conversationPreview(conv: Conversation, convKey: string | null) {
  if (conv.lastPreview === "Photo") return "Photo";
  if (conv.lastPreviewNonce && conv.lastPreviewCipher && convKey) {
    try {
      return decryptText(conv.lastPreviewNonce, conv.lastPreviewCipher, convKey);
    } catch {
      /* fall through */
    }
  }
  const plain = conv.lastPreview?.trim();
  if (plain && !PLACEHOLDER_PREVIEWS.has(plain)) return plain;
  return convKey ? "New message" : "Message";
}

export function muteFor(conv: Conversation, uid: string): MuteState | null {
  return conv.muted?.[uid] ?? null;
}

export function isMuted(conv: Conversation, uid: string) {
  return !!muteFor(conv, uid);
}

export function muteExpired(conv: Conversation, uid: string) {
  const mute = muteFor(conv, uid);
  return !!mute && mute.expiresAt <= Date.now();
}

export function mutedHasUnseen(conv: Conversation, uid: string) {
  const mute = muteFor(conv, uid);
  if (!mute) return false;
  const last = conv.lastMessageAt?.toMillis?.() ?? 0;
  return last > (mute.seenAt ?? mute.at);
}

export function hasUnread(conv: Conversation, uid: string) {
  if (!uid || !conv.lastSenderId || conv.lastSenderId === uid) return false;
  const read = conv.readAt?.[uid] ?? 0;
  const last = conv.lastMessageAt?.toMillis?.() ?? 0;
  return last > read;
}

export type VehicleOfferPayload = {
  vehicleId: string;
  title: string;
  priceLabel: string;
  detail: string;
  photo?: string | number;
  photos?: (string | number)[];
  make?: string;
  model?: string;
  year?: string;
  km?: number | null;
  bodyStyle?: string;
  dealer: string;
};

export type ChatMessage = {
  id: string;
  senderId: string;
  createdAt?: { toMillis?: () => number } | null;
  nonce?: string;
  ciphertext?: string;
  text?: string;
  type?: string;
  imageUrl?: string;
  vehicle?: VehicleOfferPayload;
};

type ChatContextValue = {
  keys: KeyPair | null;
  conversations: Conversation[];
  loading: boolean;
  otherName: (conv: Conversation, myUid: string) => string;
  otherPhoto: (conv: Conversation, myUid: string) => string;
  openConversation: (other: PublicUser) => Promise<string>;
  findUserByEmail: (email: string) => Promise<PublicUser | null>;
  convKeyFor: (conv: Conversation) => string | null;
  previewFor: (conv: Conversation) => string;
  isUnread: (conv: Conversation) => boolean;
  muteConversation: (id: string) => Promise<void>;
  unmuteConversation: (id: string) => Promise<void>;
  deleteConversation: (id: string) => Promise<void>;
  markMutedSeen: (id: string) => Promise<void>;
  markConversationRead: (id: string, at?: number) => Promise<void>;
  setViewingConversation: (id: string | null) => void;
  inboxUnread: boolean;
};

const ChatContext = createContext<ChatContextValue | null>(null);

export function ChatProvider({ children }: { children: ReactNode }) {
  const { user, guest } = useAuth();
  const { syncActiveConnections } = useBuyer();
  const [keys, setKeys] = useState<KeyPair | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [peerKeys, setPeerKeys] = useState<Record<string, string>>({});
  const [peerPhotos, setPeerPhotos] = useState<Record<string, string>>({});
  const [livePreviews, setLivePreviews] = useState<Record<string, { text: string; senderId: string; at: number }>>({});
  const [sessionUnread, setSessionUnread] = useState<Record<string, boolean>>({});
  const viewingRef = useRef<string | null>(null);
  const previewBody = useRef<(conv: Conversation) => string>(() => "New message");
  const seenMessageIds = useRef<Record<string, string>>({});
  const messagePrimed = useRef<Record<string, boolean>>({});

  useEffect(() => {
    if (!user && guest) {
      setNotificationUser(null);
      setKeys(null);
      setConversations(GUEST_CONVERSATIONS);
      syncActiveConnections(GUEST_CONVERSATIONS.filter((row) => !isMuted(row, GUEST_UID)).length);
      setLoading(false);
      return;
    }
    if (!user) {
      setNotificationUser(null);
      setKeys(null);
      setConversations([]);
      setLoading(false);
      return;
    }

    setNotificationUser(user.uid);
    let cancelled = false;
    (async () => {
      try {
        const pair = await loadOrCreateKeys(user.uid);
        if (cancelled) return;
        setKeys(pair);
        await setDoc(
          doc(db, "users", user.uid),
          {
            uid: user.uid,
            email: (user.email ?? "").toLowerCase(),
            displayName: user.displayName ?? "",
            publicKey: pair.publicKey,
            role: "buyer",
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
        void registerPushToken(user.uid);
      } catch (error) {
        reportError("Publishing encryption keys", error);
      }
    })();

    const q = query(collection(db, "conversations"), where("users", "array-contains", user.uid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows = snap.docs.map((item) => {
          const data = item.data();
          return {
            id: item.id,
            users: (data.users as string[]) ?? [],
            names: (data.names as Record<string, string>) ?? {},
            wrappedKeys: data.wrappedKeys as Record<string, WrappedKey> | undefined,
            lastMessageAt: data.lastMessageAt,
            lastPreview: data.lastPreview as string | undefined,
            lastPreviewNonce: data.lastPreviewNonce as string | undefined,
            lastPreviewCipher: data.lastPreviewCipher as string | undefined,
            latestOfferedVehicleId: data.latestOfferedVehicleId as string | undefined,
            lastSenderId: typeof data.lastSenderId === "string" ? data.lastSenderId : undefined,
            readAt: data.readAt && typeof data.readAt === "object" ? (data.readAt as Record<string, number>) : {},
            muted: (data.muted as Record<string, MuteState> | undefined) ?? {},
          } satisfies Conversation;
        });
        rows.sort((a, b) => (b.lastMessageAt?.toMillis?.() ?? 0) - (a.lastMessageAt?.toMillis?.() ?? 0));
        const uid = user.uid;
        const expired = rows.filter((row) => muteExpired(row, uid));
        expired.forEach((row) => {
          void (async () => {
            try {
              await releaseConversationOffer(row.id, uid);
              await deleteDoc(doc(db, "conversations", row.id));
            } catch (error) {
              reportError("Removing expired connection", error, { alert: false });
            }
          })();
        });
        const live = rows.filter((row) => !muteExpired(row, uid));
        setNotificationUser(uid);
        setMutedConversations(live.filter((row) => isMuted(row, uid)).map((row) => row.id));
        setConversations(live);
        syncActiveConnections(live.filter((row) => !isMuted(row, uid)).length);
        setLoading(false);
        const others = Array.from(
          new Set(live.map((row) => row.users.find((id) => id !== uid)).filter((id): id is string => !!id))
        );
        others.forEach((otherId) => {
          getDoc(doc(db, "users", otherId))
            .then((person) => {
              if (cancelled) return;
              const data = person.data();
              const url = data?.photoUrl || data?.photoURL;
              if (typeof url !== "string" || !url) return;
              setPeerPhotos((prev) => (prev[otherId] === url ? prev : { ...prev, [otherId]: url }));
            })
            .catch(() => undefined);
        });
      },
      (error) => {
        reportError("Loading conversations", error);
        setLoading(false);
      }
    );

    return () => {
      cancelled = true;
      unsub();
    };
  }, [guest, syncActiveConnections, user]);

  useEffect(() => {
    if (!user || !keys) return;
    const missing = new Set<string>();
    conversations.forEach((conv) => {
      const wrapped = conv.wrappedKeys?.[user.uid];
      if (wrapped?.from && wrapped.from !== user.uid && !peerKeys[wrapped.from]) {
        missing.add(wrapped.from);
      }
    });
    if (!missing.size) return;
    let cancelled = false;
    (async () => {
      const entries: Record<string, string> = {};
      await Promise.all(
        [...missing].map(async (uid) => {
          try {
            const snap = await getDoc(doc(db, "users", uid));
            const publicKey = snap.data()?.publicKey as string | undefined;
            if (publicKey) entries[uid] = publicKey;
          } catch {
            /* ignore — unwrap will retry */
          }
        })
      );
      if (!cancelled && Object.keys(entries).length) {
        setPeerKeys((prev) => ({ ...prev, ...entries }));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [conversations, keys, peerKeys, user]);

  const loadPeerKey = useCallback(async (uid: string) => {
    if (peerKeys[uid]) return peerKeys[uid];
    try {
      const snap = await getDoc(doc(db, "users", uid));
      const publicKey = snap.data()?.publicKey as string | undefined;
      if (publicKey) {
        setPeerKeys((prev) => ({ ...prev, [uid]: publicKey }));
        return publicKey;
      }
    } catch (error) {
      reportError("Loading user public key", error);
    }
    return null;
  }, [peerKeys]);

  const convKeyFor = useCallback(
    (conv: Conversation) => {
      if (!user || !keys) return null;
      const wrapped = conv.wrappedKeys?.[user.uid];
      if (!wrapped) return null;
      try {
        const senderPub = wrapped.from === user.uid ? keys.publicKey : peerKeys[wrapped.from];
        if (!senderPub && wrapped.from !== user.uid) {
          loadPeerKey(wrapped.from);
          return null;
        }
        return unwrapKey(wrapped, senderPub ?? keys.publicKey, keys.secretKey);
      } catch (error) {
        reportError("Decrypting conversation key", error, { alert: false });
        return null;
      }
    },
    [keys, loadPeerKey, peerKeys, user]
  );
  previewBody.current = (conv) => conversationPreview(conv, convKeyFor(conv));

  const hydratedPreviews = useRef(new Set<string>());
  useEffect(() => {
    if (!user) {
      hydratedPreviews.current.clear();
      return;
    }
    conversations.forEach((conv) => {
      if (hydratedPreviews.current.has(conv.id)) return;
      if (conv.lastPreviewNonce || (conv.lastPreview && !PLACEHOLDER_PREVIEWS.has(conv.lastPreview))) return;
      const convKey = convKeyFor(conv);
      if (!convKey) return;
      hydratedPreviews.current.add(conv.id);
      const q = query(
        collection(db, "conversations", conv.id, "messages"),
        where("users", "array-contains", user.uid),
        limit(12)
      );
      getDocs(q)
        .then((snap) => {
          const latest = [...snap.docs]
            .map((item) => item.data())
            .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0))[0];
          if (!latest) return;
          if (latest.type === "image") {
            return updateDoc(doc(db, "conversations", conv.id), { lastPreview: "Photo" });
          }
          if (latest.type === "vehicle" && latest.vehicle?.title) {
            return updateDoc(doc(db, "conversations", conv.id), { lastPreview: String(latest.vehicle.title) });
          }
          let text = String(latest.text ?? "");
          if (latest.ciphertext && latest.nonce) {
            try {
              text = decryptText(String(latest.nonce), String(latest.ciphertext), convKey);
            } catch {
              return;
            }
          }
          if (!text.trim()) return;
          const preview = encryptText(text.trim().slice(0, 120), convKey);
          return updateDoc(doc(db, "conversations", conv.id), {
            lastPreviewNonce: preview.nonce,
            lastPreviewCipher: preview.ciphertext,
          });
        })
        .catch(() => {
          hydratedPreviews.current.delete(conv.id);
        });
    });
  }, [convKeyFor, conversations, user]);

  const openConversation = useCallback(
    async (other: PublicUser) => {
      if (!user || !keys) {
        throw new Error("Not ready to chat");
      }
      if (!other.publicKey) {
        throw new Error("That account has not set up encrypted chat yet.");
      }
      const id = conversationIdFor(user.uid, other.uid);
      const ref = doc(db, "conversations", id);
      const alreadyOpen = conversations.some((item) => item.id === id);
      if (alreadyOpen) {
        return id;
      }

      const convKey = randomConvKey();
      const wrappedKeys = {
        [user.uid]: wrapKeyFor(convKey, keys.publicKey, keys.secretKey, user.uid),
        [other.uid]: wrapKeyFor(convKey, other.publicKey, keys.secretKey, user.uid),
      };

      await setDoc(ref, {
        users: [user.uid, other.uid],
        names: {
          [user.uid]: user.displayName || user.email || "Buyer",
          [other.uid]: other.displayName || other.email || "Seller",
        },
        wrappedKeys,
        lastPreview: "Encrypted chat started",
        lastMessageAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        e2e: true,
      });
      return id;
    },
    [conversations, keys, user]
  );

  const muteConversation = useCallback(
    async (id: string) => {
      if (!user) return;
      rememberMutedConversation(id);
      void dismissConversationNotifications(id);
      const now = Date.now();
      await updateDoc(doc(db, "conversations", id), {
        [`muted.${user.uid}`]: { at: now, expiresAt: now + MUTE_MS, seenAt: now },
      });
    },
    [user]
  );

  const unmuteConversation = useCallback(
    async (id: string) => {
      if (!user) return;
      forgetMutedConversation(id);
      await updateDoc(doc(db, "conversations", id), {
        [`muted.${user.uid}`]: deleteField(),
      });
    },
    [user]
  );

  const deleteConversation = useCallback(
    async (id: string) => {
      if (!user) return;
      try {
        try {
          await releaseConversationOffer(id, user.uid);
        } catch (error) {
          reportError("Listing declined vehicle", error, { alert: false });
        }
        await deleteDoc(doc(db, "conversations", id));
      } catch (error) {
        reportError("Deleting conversation", error, { alert: false });
      }
    },
    [user]
  );

  const markMutedSeen = useCallback(
    async (id: string) => {
      if (!user) return;
      const conv = conversations.find((item) => item.id === id);
      const mute = conv ? muteFor(conv, user.uid) : null;
      if (!mute) return;
      await updateDoc(doc(db, "conversations", id), {
        [`muted.${user.uid}`]: { ...mute, seenAt: Date.now() },
      });
    },
    [conversations, user]
  );

  const findUserByEmail = useCallback(async (email: string) => {
    const normalized = email.trim().toLowerCase();
    if (!normalized) return null;
    try {
      const snap = await getDocs(query(collection(db, "users"), where("email", "==", normalized), limit(1)));
      const row = snap.docs[0];
      if (!row) return null;
      const data = row.data();
      return {
        uid: row.id,
        email: data.email ?? normalized,
        displayName: data.displayName ?? "",
        publicKey: data.publicKey ?? "",
        expoPushToken: data.expoPushToken,
        voipPushToken: data.voipPushToken,
        role: data.role,
      } satisfies PublicUser;
    } catch (error) {
      reportError("Looking up user", error);
      throw error;
    }
  }, []);

  const conversationsRef = useRef(conversations);
  conversationsRef.current = conversations;
  const livePreviewsRef = useRef(livePreviews);
  livePreviewsRef.current = livePreviews;

  const markConversationRead = useCallback(
    async (id: string, at?: number) => {
      if (!user || guest) return;
      const stamp = Math.max(Date.now(), at ?? 0);
      try {
        await updateDoc(doc(db, "conversations", id), { [`readAt.${user.uid}`]: stamp });
      } catch (error) {
        reportError("Marking chat read", error, { alert: false });
      }
    },
    [guest, user]
  );

  const setViewingConversation = useCallback(
    (id: string | null) => {
      viewingRef.current = id;
      setPushViewing(id);
      if (id) setSessionUnread((prev) => (prev[id] ? { ...prev, [id]: false } : prev));
      if (!id || !user) return;
      const conv = conversationsRef.current.find((row) => row.id === id);
      const live = livePreviewsRef.current[id];
      void markConversationRead(id, Math.max(conv?.lastMessageAt?.toMillis?.() ?? 0, live?.at ?? 0));
    },
    [markConversationRead, user]
  );

  const conversationIds = conversations.map((conv) => conv.id).sort().join("|");

  useEffect(() => {
    if (!user || guest) return;
    const rows = conversationsRef.current;
    const unsubs = rows.map((conv) => {
      const col = collection(db, "conversations", conv.id, "messages");
      const mine = where("users", "array-contains", user.uid);
      let fallback: (() => void) | undefined;
      const apply = (item: { id: string; data: () => Record<string, unknown> } | undefined) => {
        if (!item) return;
        const msg = item.data();
        let text = "";
        if (msg.type === "image") text = "Photo";
        else if (msg.type === "vehicle" && msg.vehicle && typeof msg.vehicle === "object" && "title" in msg.vehicle) {
          text = `Offered ${String((msg.vehicle as { title?: string }).title ?? "a vehicle")}`;
        } else if (msg.nonce && msg.ciphertext) {
          const key = convKeyFor(conv);
          if (!key) return;
          try {
            text = decryptText(String(msg.nonce), String(msg.ciphertext), key);
          } catch {
            return;
          }
        } else {
          text = String(msg.text ?? "");
        }
        text = text.trim();
        if (!text) return;
        const created = msg.createdAt as { toMillis?: () => number } | undefined;
        const at = created?.toMillis?.() ?? Date.now();
        const senderId = String(msg.senderId ?? "");
        setLivePreviews((prev) => {
          const current = prev[conv.id];
          if (current && current.text === text && current.senderId === senderId && current.at === at) return prev;
          return { ...prev, [conv.id]: { text, senderId, at } };
        });
        const primed = messagePrimed.current[conv.id];
        messagePrimed.current[conv.id] = true;
        if (!primed || seenMessageIds.current[conv.id] === item.id) {
          seenMessageIds.current[conv.id] = item.id;
          return;
        }
        seenMessageIds.current[conv.id] = item.id;
        if (!senderId || senderId === user.uid) return;
        const current = conversationsRef.current.find((row) => row.id === conv.id) ?? conv;
        if (isMuted(current, user.uid) || isConversationMuted(conv.id)) return;
        if (viewingRef.current === conv.id) {
          void updateDoc(doc(db, "conversations", conv.id), {
            [`readAt.${user.uid}`]: Math.max(Date.now(), at),
          });
          return;
        }
        setSessionUnread((prev) => (prev[conv.id] ? prev : { ...prev, [conv.id]: true }));
        void presentLocalMessage({
          title: conv.names?.[senderId] || "New message",
          body: text.slice(0, 140),
          conversationId: conv.id,
        });
      };
      const unsub = onSnapshot(
        query(col, mine, orderBy("createdAt", "desc"), limit(1)),
        (snap) => apply(snap.docs[0]),
        () => {
          fallback = onSnapshot(query(col, mine, limit(8)), (snap) => {
            const item = [...snap.docs].sort(
              (a, b) => (b.data().createdAt?.toMillis?.() ?? 0) - (a.data().createdAt?.toMillis?.() ?? 0)
            )[0];
            apply(item);
          });
        }
      );
      return () => {
        unsub();
        fallback?.();
      };
    });
    return () => unsubs.forEach((unsub) => unsub());
  }, [conversationIds, convKeyFor, guest, user]);

  const isUnread = useCallback(
    (conv: Conversation) => {
      if (!user) return false;
      if (isMuted(conv, user.uid)) return false;
      if (sessionUnread[conv.id]) return true;
      return hasUnread(conv, user.uid);
    },
    [sessionUnread, user]
  );

  const previewFor = useCallback(
    (conv: Conversation) => livePreviews[conv.id]?.text || conversationPreview(conv, convKeyFor(conv)),
    [convKeyFor, livePreviews]
  );

  const inboxUnread = useMemo(() => {
    if (!user) return false;
    return conversations.some((conv) => isUnread(conv));
  }, [conversations, isUnread, user]);

  const value = useMemo<ChatContextValue>(
    () => ({
      keys,
      conversations,
      loading,
      otherName: (conv, myUid) => {
        const other = conv.users.find((id) => id !== myUid);
        return (other && conv.names?.[other]) || "Seller";
      },
      otherPhoto: (conv, myUid) => {
        const other = conv.users.find((id) => id !== myUid);
        return (other && peerPhotos[other]) || "";
      },
      openConversation,
      findUserByEmail,
      convKeyFor,
      previewFor,
      isUnread,
      muteConversation,
      unmuteConversation,
      deleteConversation,
      markMutedSeen,
      markConversationRead,
      setViewingConversation,
      inboxUnread,
    }),
    [
      conversations,
      convKeyFor,
      deleteConversation,
      findUserByEmail,
      isUnread,
      keys,
      loading,
      markConversationRead,
      markMutedSeen,
      muteConversation,
      openConversation,
      peerPhotos,
      previewFor,
      setViewingConversation,
      inboxUnread,
      unmuteConversation,
    ]
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export function useChat() {
  const ctx = useContext(ChatContext);
  if (!ctx) {
    throw new Error("useChat must be used inside ChatProvider");
  }
  return ctx;
}

export async function loadPublicUser(uid: string): Promise<PublicUser | null> {
  const snap = await getDoc(doc(db, "users", uid));
  if (!snap.exists()) return null;
  const data = snap.data();
  return {
    uid: snap.id,
    email: data.email ?? "",
    displayName: data.displayName || data.name || "",
    publicKey: data.publicKey ?? "",
    expoPushToken: data.expoPushToken,
    voipPushToken: data.voipPushToken,
    role: data.role,
  };
}

export async function sendChatImage(opts: {
  conversationId: string;
  senderId: string;
  users: string[];
  imageUrl: string;
}) {
  try {
    await addDoc(collection(db, "conversations", opts.conversationId, "messages"), {
      senderId: opts.senderId,
      users: opts.users,
      type: "image",
      imageUrl: opts.imageUrl,
      createdAt: serverTimestamp(),
    });
    await updateDoc(doc(db, "conversations", opts.conversationId), {
      lastMessageAt: serverTimestamp(),
      lastPreview: "Photo",
      lastPreviewNonce: deleteField(),
      lastPreviewCipher: deleteField(),
      lastSenderId: opts.senderId,
    });
    notifyChat({
      senderId: opts.senderId,
      users: opts.users,
      conversationId: opts.conversationId,
      body: "Sent a photo",
    });
  } catch (error) {
    reportError("Sending photo", error);
    throw error;
  }
}

export async function sendEncryptedMessage(opts: {
  conversationId: string;
  senderId: string;
  users: string[];
  convKey: string;
  text: string;
}) {
  const payload = encryptText(opts.text, opts.convKey);
  const preview = encryptText(opts.text.trim().slice(0, 120), opts.convKey);
  try {
    await addDoc(collection(db, "conversations", opts.conversationId, "messages"), {
      senderId: opts.senderId,
      users: opts.users,
      type: "text",
      nonce: payload.nonce,
      ciphertext: payload.ciphertext,
      createdAt: serverTimestamp(),
    });
    await updateDoc(doc(db, "conversations", opts.conversationId), {
      lastMessageAt: serverTimestamp(),
      lastPreview: "Encrypted message",
      lastPreviewNonce: preview.nonce,
      lastPreviewCipher: preview.ciphertext,
      lastSenderId: opts.senderId,
    });
    notifyChat({
      senderId: opts.senderId,
      users: opts.users,
      conversationId: opts.conversationId,
      body: opts.text.trim() || "New message",
    });
  } catch (error) {
    reportError("Sending message", error);
    throw error;
  }
}

const MESSAGE_PAGE = 80;

function messageTime(row: { createdAt?: { toMillis?: () => number } | null }) {
  const ms = row.createdAt?.toMillis?.();
  return typeof ms === "number" ? ms : Number.MAX_SAFE_INTEGER;
}

function mapMessageDocs(snap: { docs: { id: string; data: (options?: { serverTimestamps?: "estimate" | "previous" | "none" }) => Record<string, unknown> }[] }) {
  const rows = snap.docs.map((item) => {
    const data = item.data({ serverTimestamps: "estimate" });
    return {
      id: item.id,
      senderId: data.senderId as string,
      createdAt: data.createdAt as ChatMessage["createdAt"],
      nonce: data.nonce as string | undefined,
      ciphertext: data.ciphertext as string | undefined,
      text: data.text as string | undefined,
      type: data.type as string | undefined,
      imageUrl: data.imageUrl as string | undefined,
      vehicle: data.vehicle as VehicleOfferPayload | undefined,
    } satisfies ChatMessage;
  });
  rows.sort((a, b) => messageTime(a) - messageTime(b) || a.id.localeCompare(b.id));
  return rows;
}

export function listenMessages(conversationId: string, uid: string, onRows: (rows: ChatMessage[]) => void) {
  const col = collection(db, "conversations", conversationId, "messages");
  const apply = (snap: Parameters<typeof mapMessageDocs>[0]) => onRows(mapMessageDocs(snap));
  const fallback = query(col, where("users", "array-contains", uid), limit(MESSAGE_PAGE));
  const fast = query(col, where("users", "array-contains", uid), orderBy("createdAt", "desc"), limit(MESSAGE_PAGE));
  let unsub = onSnapshot(fast, (snap) => apply(snap), () => {
    unsub();
    unsub = onSnapshot(fallback, (snap) => apply(snap), (error) => reportError("Loading messages", error));
  });
  return () => unsub();
}
