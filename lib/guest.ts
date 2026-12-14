import type { BuyerProfile } from "@/lib/buyer";
import type { ChatMessage, Conversation } from "@/lib/chat";
import type { OfferedVehicle } from "@/lib/vehicles";
import { router } from "expo-router";
import { Alert } from "react-native";

export const GUEST_STORAGE_KEY = "carloop.guest";
export const GUEST_UID = "guest-preview";

const ago = (ms: number) => ({ toMillis: () => Date.now() - ms });

export const GUEST_PROFILE: BuyerProfile = {
  name: "Jordan Walsh",
  firstName: "Jordan",
  lastName: "Walsh",
  status: "",
  location: "Toronto, ON",
  placeId: "guest-toronto",
  lat: 43.6532,
  lng: -79.3832,
  geohash: "dpz83",
  geohashPrefixes: ["dpz", "dpz8", "dpz83"],
  locationCity: "Toronto",
  locationRegion: "ON",
  locationCountry: "CA",
  locationPostal: "M5V",
  bio: "Commuting downtown and weekend trips up north. Looking for a reliable SUV that can handle winter without a huge payment.",
  timeline: "",
  condition: "",
  payment: "Finance",
  currentVehicle: "2016 Honda Civic",
  preapproved: "Will apply",
  photoUrl: "",
  income: "95000",
  creditScore: "720",
  connectionLimit: 5,
  acceptingChats: true,
  filterTags: ["AWD", "Certified Pre-Owned"],
  preferences: [
    { id: "guest-budget", kind: "budget", label: "Budget", minPrice: 28000, maxPrice: 42000 },
    { id: "guest-pay", kind: "payment", label: "Monthly", maxPayment: 650 },
    { id: "guest-km", kind: "mileage", label: "Kilometres", maxKm: 80000 },
  ],
  interests: [
    {
      id: "guest-crv",
      make: "Honda",
      model: "CR-V",
      trim: "Touring",
      yearMin: 2021,
      yearMax: 2024,
      bodyStyle: "SUV",
      color: "White",
      condition: "Used",
      tags: [],
    },
    {
      id: "guest-rav4",
      make: "Toyota",
      model: "RAV4 Hybrid",
      trim: "XLE",
      yearMin: 2022,
      yearMax: 2025,
      bodyStyle: "SUV",
      color: "",
      condition: "Used",
      tags: [],
    },
  ],
};

const CRV = require("../assets/images/preview/crv.jpg");
const RAV4 = require("../assets/images/preview/rav4.jpg");
const CX5 = require("../assets/images/preview/cx5.jpg");

export const GUEST_VEHICLES: OfferedVehicle[] = [
  {
    id: "guest-v-crv",
    title: "2023 Honda CR-V Touring",
    detail: "31K km • SUV",
    priceLabel: "$38,900",
    dealer: "Parkdale Honda",
    photo: CRV,
    photos: [CRV],
    make: "Honda",
    model: "CR-V",
    year: "2023",
    km: 31000,
    bodyStyle: "SUV",
    price: 38900,
    lat: 43.64,
    lng: -79.43,
    sellerId: "demo-parkdale",
    dealershipId: "demo-parkdale",
    status: "in_chat",
    offeredToBuyerId: GUEST_UID,
  },
  {
    id: "guest-v-rav4",
    title: "2022 Toyota RAV4 Hybrid XLE",
    detail: "44K km • SUV",
    priceLabel: "$36,450",
    dealer: "Lakeshore Toyota",
    photo: RAV4,
    photos: [RAV4],
    make: "Toyota",
    model: "RAV4 Hybrid",
    year: "2022",
    km: 44000,
    bodyStyle: "SUV",
    price: 36450,
    lat: 43.63,
    lng: -79.41,
    sellerId: "demo-lakeshore",
    dealershipId: "demo-lakeshore",
    status: "recently_offered",
  },
  {
    id: "guest-v-cx5",
    title: "2021 Mazda CX-5 GT",
    detail: "52K km • SUV",
    priceLabel: "$31,200",
    dealer: "Parkdale Honda",
    photo: CX5,
    photos: [CX5],
    make: "Mazda",
    model: "CX-5",
    year: "2021",
    km: 52000,
    bodyStyle: "SUV",
    price: 31200,
    sellerId: "demo-parkdale",
    dealershipId: "demo-parkdale",
    status: "recently_offered",
    lat: 43.65,
    lng: -79.4,
  },
];

export const GUEST_CONVERSATIONS: Conversation[] = [
  {
    id: "guest-parkdale",
    users: [GUEST_UID, "demo-parkdale"],
    names: { [GUEST_UID]: "Jordan Walsh", "demo-parkdale": "Parkdale Honda" },
    lastPreview: "Yes — we can hold it through Saturday if you want a walkthrough.",
    lastMessageAt: ago(1000 * 60 * 42),
  },
  {
    id: "guest-lakeshore",
    users: [GUEST_UID, "demo-lakeshore"],
    names: { [GUEST_UID]: "Jordan Walsh", "demo-lakeshore": "Lakeshore Toyota" },
    lastPreview: "Your RAV4 Hybrid interest matched a certified one on our lot.",
    lastMessageAt: ago(1000 * 60 * 60 * 5),
    muted: {
      [GUEST_UID]: { at: Date.now() - 1000 * 60 * 60, expiresAt: Date.now() + 1000 * 60 * 60 * 23, seenAt: 0 },
    },
  },
];

export const GUEST_MESSAGES: Record<string, ChatMessage[]> = {
  "guest-parkdale": [
    {
      id: "m1",
      senderId: "demo-parkdale",
      createdAt: ago(1000 * 60 * 80),
      type: "text",
      text: "Hi Jordan — saw you’re looking for a CR-V. We have a 2023 Touring that just came in.",
    },
    {
      id: "m2",
      senderId: "demo-parkdale",
      createdAt: ago(1000 * 60 * 78),
      type: "vehicle",
      text: "",
      vehicle: {
        vehicleId: "guest-v-crv",
        title: "2023 Honda CR-V Touring",
        priceLabel: "$38,900",
        detail: "31K km • SUV",
        photo: GUEST_VEHICLES[0].photo,
        photos: GUEST_VEHICLES[0].photos,
        make: "Honda",
        model: "CR-V",
        year: "2023",
        km: 31000,
        bodyStyle: "SUV",
        dealer: "Parkdale Honda",
      },
    },
    {
      id: "m3",
      senderId: GUEST_UID,
      createdAt: ago(1000 * 60 * 50),
      type: "text",
      text: "Is that still available this week?",
    },
    {
      id: "m4",
      senderId: "demo-parkdale",
      createdAt: ago(1000 * 60 * 42),
      type: "text",
      text: "Yes — we can hold it through Saturday if you want a walkthrough.",
    },
  ],
  "guest-lakeshore": [
    {
      id: "m1",
      senderId: "demo-lakeshore",
      createdAt: ago(1000 * 60 * 60 * 5),
      type: "text",
      text: "Your RAV4 Hybrid interest matched a certified one on our lot.",
    },
    {
      id: "m2",
      senderId: "demo-lakeshore",
      createdAt: ago(1000 * 60 * 60 * 5 - 20000),
      type: "vehicle",
      text: "",
      vehicle: {
        vehicleId: "guest-v-rav4",
        title: "2022 Toyota RAV4 Hybrid XLE",
        priceLabel: "$36,450",
        detail: "44K km • SUV",
        photo: GUEST_VEHICLES[1].photo,
        photos: GUEST_VEHICLES[1].photos,
        make: "Toyota",
        model: "RAV4 Hybrid",
        year: "2022",
        km: 44000,
        bodyStyle: "SUV",
        dealer: "Lakeshore Toyota",
      },
    },
  ],
};

export function openCreateAccount() {
  router.push({ pathname: "/login", params: { mode: "register" } });
}

export function promptCreateAccount(message = "Create an account to talk with dealerships and save your buyer profile.") {
  Alert.alert("Create an account", message, [
    { text: "Not now", style: "cancel" },
    { text: "Create account", onPress: openCreateAccount },
  ]);
}
