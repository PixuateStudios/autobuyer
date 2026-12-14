import { saveProfilePhoto } from "@/lib/avatar";
import { displayNameFor, useAuth } from "@/lib/auth";
import {
  DEFAULT_CONNECTION_LIMIT,
  displayProfileName,
  emptyProfile,
  isDiscoverable,
  splitName,
  type BuyerPreference,
  type BuyerProfile,
  type VehicleInterest,
} from "@/lib/buyer";
import { GUEST_PROFILE } from "@/lib/guest";
import { db } from "@/lib/firebase";
import { reportError } from "@/lib/errors";
import { doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { updateProfile } from "firebase/auth";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

type BuyerContextValue = {
  profile: BuyerProfile;
  loading: boolean;
  error: string;
  saveProfile: (next: Partial<BuyerProfile>) => Promise<void>;
  setPhoto: (uri: string) => Promise<void>;
  removePhoto: () => Promise<void>;
  upsertPreference: (pref: BuyerPreference) => Promise<void>;
  removePreference: (id: string) => Promise<void>;
  upsertInterest: (interest: VehicleInterest) => Promise<void>;
  removeInterest: (id: string) => Promise<void>;
  activeConnectionCount: number;
  syncActiveConnections: (count: number) => void;
};

const BuyerContext = createContext<BuyerContextValue | null>(null);

function str(data: Record<string, unknown>, key: string) {
  const value = data[key];
  return typeof value === "string" ? value : "";
}

function num(data: Record<string, unknown>, key: string) {
  const value = data[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function strings(data: Record<string, unknown>, key: string) {
  const value = data[key];
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function parseProfile(data: Record<string, unknown> | undefined, fallbackName: string): BuyerProfile {
  const base = emptyProfile(fallbackName);
  if (!data) {
    return base;
  }
  const name = str(data, "name").trim() ? str(data, "name") : fallbackName;
  const split = splitName(name);
  const limitRaw = data.connectionLimit;
  const connectionLimit =
    limitRaw === null
      ? null
      : typeof limitRaw === "number" && Number.isFinite(limitRaw)
        ? limitRaw
        : DEFAULT_CONNECTION_LIMIT;
  return {
    ...base,
    name,
    firstName: str(data, "firstName").trim() || split.firstName,
    lastName: str(data, "lastName").trim() || split.lastName,
    status: str(data, "status"),
    location: str(data, "location"),
    placeId: str(data, "placeId"),
    lat: num(data, "lat"),
    lng: num(data, "lng"),
    geohash: str(data, "geohash"),
    geohashPrefixes: strings(data, "geohashPrefixes"),
    locationCity: str(data, "locationCity"),
    locationRegion: str(data, "locationRegion"),
    locationCountry: str(data, "locationCountry"),
    locationPostal: str(data, "locationPostal"),
    bio: str(data, "bio"),
    timeline: str(data, "timeline"),
    condition: str(data, "condition"),
    payment: str(data, "payment"),
    currentVehicle: str(data, "currentVehicle"),
    preapproved: str(data, "preapproved"),
    photoUrl: str(data, "photoUrl") || str(data, "photoURL"),
    income: str(data, "income"),
    creditScore: str(data, "creditScore"),
    connectionLimit,
    acceptingChats: data.acceptingChats !== false,
    filterTags: strings(data, "filterTags"),
    preferences: Array.isArray(data.preferences) ? (data.preferences as BuyerPreference[]) : [],
    interests: Array.isArray(data.interests)
      ? (data.interests as VehicleInterest[]).map((item) => ({
          ...item,
          tags: item.tags ?? [],
        }))
      : [],
    meetCode: str(data, "meetCode"),
  };
}

export function BuyerProvider({ children }: { children: ReactNode }) {
  const { user, guest } = useAuth();
  const [profile, setProfile] = useState<BuyerProfile>(emptyProfile());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeConnectionCount, setActiveConnectionCount] = useState(0);
  const activeCountRef = useRef(0);
  const profileRef = useRef(profile);
  const lastDiscoverable = useRef<boolean | null>(null);
  const hydrated = useRef(false);

  const commit = useCallback((next: BuyerProfile) => {
    profileRef.current = next;
    setProfile(next);
  }, []);

  useEffect(() => {
    if (user) {
      setLoading(true);
      const ref = doc(db, "buyers", user.uid);
      const unsub = onSnapshot(
        ref,
        (snap) => {
          const next = parseProfile(snap.data(), displayNameFor(user));
          hydrated.current = true;
          profileRef.current = next;
          setProfile((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
          setError("");
          setLoading(false);
        },
        (err) => {
          reportError("Loading buyer profile", err);
          setError(err.message);
          commit(emptyProfile(displayNameFor(user)));
          setLoading(false);
        }
      );
      return unsub;
    }

    hydrated.current = false;
    if (guest) {
      commit(GUEST_PROFILE);
      setError("");
      setLoading(false);
      return;
    }
    commit(emptyProfile());
    setLoading(false);
  }, [commit, guest, user]);

  const persist = useCallback(
    async (next: BuyerProfile) => {
      if (!user) {
        throw new Error("Not signed in");
      }
      const cleaned: BuyerProfile = JSON.parse(JSON.stringify(next));
      try {
        await setDoc(
          doc(db, "buyers", user.uid),
          {
            ...cleaned,
            uid: user.uid,
            email: user.email ?? "",
            name: displayProfileName(cleaned),
            discoverable: isDiscoverable(cleaned, activeCountRef.current),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } catch (error) {
        reportError("Saving buyer profile", error);
        throw error;
      }
      const shown = displayProfileName(cleaned);
      if (shown && shown !== user.displayName) {
        await updateProfile(user, { displayName: shown });
      }
    },
    [user]
  );

  const saveProfile = useCallback(
    async (partial: Partial<BuyerProfile>) => {
      const next = { ...profileRef.current, ...partial };
      commit(next);
      await persist(next);
    },
    [commit, persist]
  );

  const setPhoto = useCallback(
    async (uri: string) => {
      if (!user) {
        throw new Error("Not signed in");
      }
      const photoUrl = await saveProfilePhoto(user, uri);
      await saveProfile({ photoUrl });
    },
    [saveProfile, user]
  );

  const removePhoto = useCallback(async () => {
    await saveProfile({ photoUrl: "" });
  }, [saveProfile]);

  const upsertPreference = useCallback(
    async (pref: BuyerPreference) => {
      const current = profileRef.current;
      const existing = current.preferences.some((item) => item.id === pref.id);
      const preferences = existing
        ? current.preferences.map((item) => (item.id === pref.id ? pref : item))
        : [...current.preferences, pref];
      const next = { ...current, preferences };
      commit(next);
      await persist(next);
    },
    [commit, persist]
  );

  const removePreference = useCallback(
    async (id: string) => {
      const current = profileRef.current;
      const next = { ...current, preferences: current.preferences.filter((item) => item.id !== id) };
      commit(next);
      await persist(next);
    },
    [commit, persist]
  );

  const upsertInterest = useCallback(
    async (interest: VehicleInterest) => {
      const current = profileRef.current;
      const existing = current.interests.some((item) => item.id === interest.id);
      const interests = existing
        ? current.interests.map((item) => (item.id === interest.id ? interest : item))
        : [...current.interests, interest];
      const next = { ...current, interests };
      commit(next);
      await persist(next);
    },
    [commit, persist]
  );

  const removeInterest = useCallback(
    async (id: string) => {
      const current = profileRef.current;
      const next = { ...current, interests: current.interests.filter((item) => item.id !== id) };
      commit(next);
      await persist(next);
    },
    [commit, persist]
  );

  const syncActiveConnections = useCallback(
    (count: number) => {
      activeCountRef.current = count;
      setActiveConnectionCount((prev) => {
        if (prev === count) return prev;
        return count;
      });
    },
    []
  );

  useEffect(() => {
    hydrated.current = false;
    lastDiscoverable.current = null;
  }, [guest, user?.uid]);

  useEffect(() => {
    if (!user || guest || loading || !hydrated.current) return;
    const discoverable = isDiscoverable(profileRef.current, activeConnectionCount);
    if (lastDiscoverable.current === discoverable) return;
    lastDiscoverable.current = discoverable;
    setDoc(
      doc(db, "buyers", user.uid),
      { discoverable, updatedAt: serverTimestamp() },
      { merge: true }
    ).catch(() => undefined);
  }, [activeConnectionCount, guest, loading, profile, user]);

  const value = useMemo(
    () => ({
      profile,
      loading,
      error,
      saveProfile,
      setPhoto,
      removePhoto,
      upsertPreference,
      removePreference,
      upsertInterest,
      removeInterest,
      activeConnectionCount,
      syncActiveConnections,
    }),
    [
      profile,
      loading,
      error,
      saveProfile,
      setPhoto,
      removePhoto,
      upsertPreference,
      removePreference,
      upsertInterest,
      removeInterest,
      activeConnectionCount,
      syncActiveConnections,
    ]
  );

  return <BuyerContext.Provider value={value}>{children}</BuyerContext.Provider>;
}

export function useBuyer() {
  const ctx = useContext(BuyerContext);
  if (!ctx) {
    throw new Error("useBuyer must be used inside BuyerProvider");
  }
  return ctx;
}
