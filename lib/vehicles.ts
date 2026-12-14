import { reportError } from "@/lib/errors";
import { notifySellerInterest } from "@/lib/push";
import { db } from "@/lib/firebase";
import { distanceKm } from "@/lib/geohash";
import {
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  type Timestamp,
} from "firebase/firestore";

export const NEARBY_OFFER_KM = 80;

export type VehiclePhoto = string | number;

export function vehiclePhotoSource(photo: VehiclePhoto) {
  return typeof photo === "number" ? photo : { uri: photo };
}

export type OfferedVehicle = {
  id: string;
  title: string;
  detail: string;
  priceLabel: string;
  dealer: string;
  sellerName?: string;
  dealershipName?: string;
  photo?: VehiclePhoto;
  photos: VehiclePhoto[];
  make: string;
  model: string;
  year: string;
  km: number | null;
  bodyStyle: string;
  condition?: string;
  fuel?: string;
  transmission?: string;
  drivetrain?: string;
  engine?: string;
  seats?: string;
  color?: string;
  price: number;
  lat: number | null;
  lng: number | null;
  sellerId: string;
  dealershipId: string;
  status: string;
  declinedByBuyerId?: string;
  offeredToBuyerId?: string;
  offeredConversationId?: string;
  interestedBuyerIds?: string[];
};

export function priceLabel(value: number) {
  if (!Number.isFinite(value)) return "";
  return `$${Math.round(value).toLocaleString()}`;
}

function money(value: unknown) {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return "";
  return priceLabel(n);
}

function formatKm(value: unknown) {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return "";
  if (n >= 1000) return `${Math.round(n / 1000)}K km`;
  return `${n} km`;
}

function num(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const n = Number(value.replace(/[^0-9.]/g, ""));
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function specText(data: Record<string, unknown>, key: string) {
  return typeof data[key] === "string" ? data[key].trim() : "";
}

function parseVehicle(id: string, data: Record<string, unknown>): OfferedVehicle {
  const make = typeof data.make === "string" ? data.make : "";
  const model = typeof data.model === "string" ? data.model : "";
  const year = data.year != null ? String(data.year) : "";
  const title =
    (typeof data.title === "string" && data.title) ||
    [year, make, model].filter(Boolean).join(" ") ||
    "Vehicle";
  const photos = Array.isArray(data.photos) ? data.photos : Array.isArray(data.images) ? data.images : [];
  const photo =
    (typeof data.photo === "string" && data.photo) ||
    (typeof data.imageUrl === "string" && data.imageUrl) ||
    (typeof photos[0] === "string" ? photos[0] : undefined);
  const sellerName = typeof data.sellerName === "string" ? data.sellerName.trim() : "";
  const dealershipName = typeof data.dealerName === "string" ? data.dealerName.trim() : "";
  const dealer = dealershipName || sellerName || "Dealership";
  const body = typeof data.bodyStyle === "string" ? data.bodyStyle : typeof data.body === "string" ? data.body : "";
  const km = num(data.km) ?? num(data.mileage) ?? num(data.miles);
  const photoList = [
    ...(typeof photo === "string" && photo ? [photo] : []),
    ...photos.filter((item): item is string => typeof item === "string" && item !== photo),
  ];
  const detail = [formatKm(km), body].filter(Boolean).join(" • ");
  const price = typeof data.price === "number" ? data.price : Number(data.price) || Number(data.askingPrice) || 0;
  return {
    id,
    title,
    detail,
    priceLabel: money(price),
    dealer,
    sellerName,
    dealershipName,
    photo: photoList[0] || photo,
    photos: photoList,
    make,
    model,
    year,
    km,
    bodyStyle: body,
    condition: specText(data, "condition"),
    fuel: specText(data, "fuel"),
    transmission: specText(data, "transmission"),
    drivetrain: specText(data, "drivetrain"),
    engine: specText(data, "engine"),
    seats: specText(data, "seats"),
    color: specText(data, "color"),
    price,
    lat: num(data.lat),
    lng: num(data.lng),
    sellerId: typeof data.sellerId === "string" ? data.sellerId : "",
    dealershipId: typeof data.dealershipId === "string" ? data.dealershipId : "",
    status: typeof data.status === "string" ? data.status : "",
    declinedByBuyerId: typeof data.declinedByBuyerId === "string" ? data.declinedByBuyerId : undefined,
    offeredToBuyerId: typeof data.offeredToBuyerId === "string" ? data.offeredToBuyerId : undefined,
    offeredConversationId: typeof data.offeredConversationId === "string" ? data.offeredConversationId : undefined,
    interestedBuyerIds: Array.isArray(data.interestedBuyerIds)
      ? data.interestedBuyerIds.filter((item): item is string => typeof item === "string")
      : [],
  };
}

function createdMs(data: Record<string, unknown>) {
  const created =
    (data.recentlyOfferedAt as Timestamp | undefined) ??
    (data.offeredAt as Timestamp | undefined) ??
    (data.createdAt as Timestamp | undefined);
  return created?.toMillis?.() ?? 0;
}

function stillLive(data: Record<string, unknown>) {
  const expire = data.expireAt as Timestamp | undefined;
  const ms = expire?.toMillis?.();
  return !ms || ms > Date.now();
}

function isRecentlyOffered(data: Record<string, unknown>) {
  return data.status === "recently_offered";
}

function declinedByBuyer(data: Record<string, unknown>, buyerId: string) {
  if (data.declinedByBuyerId === buyerId) return true;
  return Array.isArray(data.declinedByBuyerIds) && data.declinedByBuyerIds.includes(buyerId);
}

function toRows(
  docs: { id: string; data: Record<string, unknown> }[],
  origin: { lat: number; lng: number } | null,
  excludeBuyerId?: string
) {
  return docs
    .filter((item) => stillLive(item.data) && isRecentlyOffered(item.data))
    .filter((item) => !excludeBuyerId || !declinedByBuyer(item.data, excludeBuyerId))
    .filter((item) => {
      if (!origin) return true;
      const lat = num(item.data.lat);
      const lng = num(item.data.lng);
      if (lat == null || lng == null) return true;
      return distanceKm(origin.lat, origin.lng, lat, lng) <= NEARBY_OFFER_KM;
    })
    .sort((a, b) => createdMs(b.data) - createdMs(a.data))
    .slice(0, 8)
    .map((item) => parseVehicle(item.id, item.data));
}

export type OfferBoards = {
  toYou: OfferedVehicle[];
  toOthers: OfferedVehicle[];
};

function sortRows(docs: { id: string; data: Record<string, unknown> }[]) {
  return [...docs].sort((a, b) => createdMs(b.data) - createdMs(a.data));
}

export function listenOfferBoards(
  origin: { lat: number; lng: number } | null,
  buyerId: string,
  conversationVehicleIds: () => string[],
  onBoards: (boards: OfferBoards) => void
) {
  const othersQuery = query(collection(db, "vehicles"), where("status", "==", "recently_offered"), limit(40));
  const yoursQuery = buyerId
    ? query(collection(db, "vehicles"), where("offeredToBuyerId", "==", buyerId), limit(20))
    : null;

  let others: { id: string; data: Record<string, unknown> }[] = [];
  let yours: { id: string; data: Record<string, unknown> }[] = [];
  let ticket = 0;

  const publish = () => {
    const current = ++ticket;
    const mineIds = new Set(conversationVehicleIds().filter(Boolean));
    const yourDocs = yours.filter((item) => stillLive(item.data) && !declinedByBuyer(item.data, buyerId));
    const known = new Set(yourDocs.map((item) => item.id));
    const missing = [...mineIds].filter((id) => !known.has(id));
    void (async () => {
      const extras = await Promise.all(
        missing.map(async (id) => {
          try {
            const snap = await getDoc(doc(db, "vehicles", id));
            if (!snap.exists()) return null;
            const data = snap.data() as Record<string, unknown>;
            if (!stillLive(data) || declinedByBuyer(data, buyerId)) return null;
            return { id: snap.id, data };
          } catch {
            return null;
          }
        })
      );
      if (current !== ticket) return;
      const toYou = sortRows([...yourDocs, ...extras.filter((item): item is { id: string; data: Record<string, unknown> } => !!item)])
        .slice(0, 8)
        .map((item) => parseVehicle(item.id, item.data));
      const toYouIds = new Set(toYou.map((item) => item.id));
      const toOthers = toRows(others, origin, buyerId).filter(
        (item) => item.offeredToBuyerId !== buyerId && !toYouIds.has(item.id)
      );
      onBoards({ toYou, toOthers });
    })();
  };

  const unsubOthers = onSnapshot(
    othersQuery,
    (snap) => {
      others = snap.docs.map((item) => ({ id: item.id, data: item.data() as Record<string, unknown> }));
      publish();
    },
    (error) => {
      reportError("Loading offered vehicles", error, { alert: false });
      others = [];
      publish();
    }
  );
  const unsubYours = yoursQuery
    ? onSnapshot(
        yoursQuery,
        (snap) => {
          yours = snap.docs.map((item) => ({ id: item.id, data: item.data() as Record<string, unknown> }));
          publish();
        },
        (error) => {
          reportError("Loading your offers", error, { alert: false });
          yours = [];
          publish();
        }
      )
    : () => undefined;

  return () => {
    ticket += 1;
    unsubOthers();
    unsubYours();
  };
}

export async function getOfferedVehicle(id: string) {
  const snap = await getDoc(doc(db, "vehicles", id));
  if (!snap.exists()) return null;
  return parseVehicle(snap.id, snap.data() as Record<string, unknown>);
}

export async function setVehicleInterest(vehicleId: string, buyerId: string, interested: boolean) {
  await updateDoc(doc(db, "vehicles", vehicleId), {
    interestedBuyerIds: interested ? arrayUnion(buyerId) : arrayRemove(buyerId),
    [`interestedAt.${buyerId}`]: interested ? serverTimestamp() : null,
  });
}

export async function releaseConversationOffer(conversationId: string, buyerId: string) {
  const convSnap = await getDoc(doc(db, "conversations", conversationId));
  let vehicleId = typeof convSnap.data()?.latestOfferedVehicleId === "string" ? convSnap.data()?.latestOfferedVehicleId : "";
  if (!vehicleId) {
    try {
      const snap = await getDocs(
        query(
          collection(db, "conversations", conversationId, "messages"),
          where("users", "array-contains", buyerId),
          orderBy("createdAt", "desc"),
          limit(20)
        )
      );
      const latest = snap.docs.map((item) => item.data()).find((row) => row.type === "vehicle" && row.vehicle?.vehicleId);
      vehicleId = latest?.vehicle?.vehicleId || "";
    } catch {
      return;
    }
  }
  if (!vehicleId) return;
  await updateDoc(doc(db, "vehicles", vehicleId), {
    status: "recently_offered",
    recentlyOfferedAt: serverTimestamp(),
    declinedByBuyerId: buyerId,
    declinedByBuyerIds: arrayUnion(buyerId),
    offeredConversationId: conversationId,
  });
}

export async function markBuyerVehicleInterest(opts: {
  vehicleId: string;
  buyerId: string;
  title: string;
  photo?: VehiclePhoto;
  sellerId: string;
  dealershipId?: string;
}) {
  await setVehicleInterest(opts.vehicleId, opts.buyerId, true);
  await updateDoc(doc(db, "buyers", opts.buyerId), {
    interestedVehicle: {
      id: opts.vehicleId,
      title: opts.title,
      photo: typeof opts.photo === "string" ? opts.photo : "",
      sellerId: opts.sellerId,
      dealershipId: opts.dealershipId || opts.sellerId,
    },
    interestedAt: serverTimestamp(),
  });
  notifySellerInterest({ sellerId: opts.sellerId, buyerId: opts.buyerId, title: opts.title });
}
