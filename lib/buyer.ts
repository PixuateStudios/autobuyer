type IconName =
  | "car-sport-outline"
  | "cash-outline"
  | "speedometer-outline"
  | "location-outline"
  | "add-circle-outline"
  | "pricetag-outline"
  | "card-outline";

export type PreferenceKind = "body" | "budget" | "payment" | "mileage" | "location" | "custom";

export const DEFAULT_CONNECTION_LIMIT = 5;

export type BuyerPreference = {
  id: string;
  kind: PreferenceKind;
  label: string;
  bodyStyle?: string;
  minPrice?: number;
  maxPrice?: number;
  minPayment?: number;
  maxPayment?: number;
  minKm?: number;
  maxKm?: number;
  minMiles?: number;
  maxMiles?: number;
  city?: string;
  nearby?: boolean;
  customValue?: string;
};

export type VehicleInterest = {
  id: string;
  make: string;
  model: string;
  trim?: string;
  yearMin?: number;
  yearMax?: number;
  bodyStyle?: string;
  color?: string;
  condition?: string;
  vehicleStatus?: string;
  maxKm?: number;
  fuel?: string;
  transmission?: string;
  drivetrain?: string;
  engine?: string;
  seats?: string;
  tags: string[];
};

export type BuyerProfile = {
  name: string;
  firstName: string;
  lastName: string;
  status: string;
  location: string;
  placeId: string;
  lat: number | null;
  lng: number | null;
  geohash: string;
  geohashPrefixes: string[];
  locationCity: string;
  locationRegion: string;
  locationCountry: string;
  locationPostal: string;
  bio: string;
  timeline: string;
  condition: string;
  payment: string;
  currentVehicle: string;
  preapproved: string;
  photoUrl: string;
  income: string;
  creditScore: string;
  connectionLimit: number | null;
  acceptingChats: boolean;
  filterTags: string[];
  preferences: BuyerPreference[];
  interests: VehicleInterest[];
  meetCode?: string;
};

export function splitName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return { firstName: "", lastName: "" };
  if (parts.length === 1) return { firstName: parts[0], lastName: "" };
  return { firstName: parts[0], lastName: parts.slice(1).join(" ") };
}

export function displayProfileName(profile: Pick<BuyerProfile, "name" | "firstName" | "lastName">) {
  const combined = `${profile.firstName} ${profile.lastName}`.trim();
  return combined || profile.name.trim() || "Your profile";
}

export const emptyProfile = (name = ""): BuyerProfile => {
  const { firstName, lastName } = splitName(name);
  return {
    name: name.trim(),
    firstName,
    lastName,
    status: "",
    location: "",
    placeId: "",
    lat: null,
    lng: null,
    geohash: "",
    geohashPrefixes: [],
    locationCity: "",
    locationRegion: "",
    locationCountry: "",
    locationPostal: "",
    bio: "",
    timeline: "",
    condition: "",
    payment: "",
    currentVehicle: "",
    preapproved: "",
    photoUrl: "",
    income: "",
    creditScore: "",
    connectionLimit: DEFAULT_CONNECTION_LIMIT,
    acceptingChats: true,
    filterTags: [],
    preferences: [],
    interests: [],
  };
};

export function newId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export const BODY_STYLES = [
  "SUV",
  "Crossover",
  "Sedan",
  "Truck",
  "Coupe",
  "Hatchback",
  "Wagon",
  "Van",
  "Convertible",
];

export const STATUS_OPTIONS = [
  "Serious Buyer",
  "Ready this month",
  "First-time buyer",
  "Just browsing",
];

export const TIMELINE_OPTIONS = [
  "This week",
  "This month",
  "1–3 months",
  "Just researching",
];

export const CONDITION_OPTIONS = ["New", "Used", "Either"];

export const VEHICLE_STATUS_OPTIONS = ["Clean", "Rebuild"];

export const PAYMENT_OPTIONS = ["Finance", "Lease", "Cash", "Not sure"];

export const PREAPPROVED_OPTIONS = ["Pre-approved", "Will apply", "Paying cash"];

export const INTEREST_TAG_SUGGESTIONS = [
  "Dealer Maintained",
  "Certified Pre-Owned",
  "AWD",
  "Low kms",
  "One Owner",
  "No Accidents",
];

export const PREFERENCE_KINDS: {
  kind: PreferenceKind;
  title: string;
  hint: string;
  icon: IconName;
  color: string;
}[] = [
  { kind: "budget", title: "Price range", hint: "Min and max you're comfortable paying", icon: "cash-outline", color: "#F87000" },
  { kind: "payment", title: "Monthly payment", hint: "What you can do each month", icon: "card-outline", color: "#0060F8" },
  { kind: "mileage", title: "Kilometres", hint: "How many kilometres is too many", icon: "speedometer-outline", color: "#0047C2" },
  { kind: "custom", title: "Tags", hint: "AWD, 7 seats, hybrid — applies to every interest", icon: "pricetag-outline", color: "#3B82F6" },
  { kind: "body", title: "Body style", hint: "If you are not sure of a model", icon: "car-sport-outline", color: "#0060F8" },
  { kind: "location", title: "Location", hint: "City or area you'll buy in", icon: "location-outline", color: "#0A1B4A" },
];

export function preferenceMeta(kind: PreferenceKind) {
  return PREFERENCE_KINDS.find((item) => item.kind === kind) ?? PREFERENCE_KINDS[3];
}

function compactMoney(value: number) {
  if (value >= 1000) {
    const k = value / 1000;
    return `$${Number.isInteger(k) ? k : k.toFixed(1)}K`;
  }
  return `$${value}`;
}

function compactKm(value: number) {
  if (value >= 1000) {
    const k = value / 1000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)}K km`;
  }
  return `${value} km`;
}

function odometerRange(pref: BuyerPreference) {
  return {
    min: pref.minKm ?? pref.minMiles,
    max: pref.maxKm ?? pref.maxMiles,
  };
}

export function formatPreference(pref: BuyerPreference) {
  if (pref.kind === "body") {
    return pref.bodyStyle || pref.label;
  }
  if (pref.kind === "budget") {
    if (pref.minPrice != null && pref.maxPrice != null) {
      return `${compactMoney(pref.minPrice)} – ${compactMoney(pref.maxPrice)}`;
    }
    if (pref.maxPrice != null) return `Under ${compactMoney(pref.maxPrice)}`;
    if (pref.minPrice != null) return `${compactMoney(pref.minPrice)}+`;
  }
  if (pref.kind === "payment") {
    if (pref.minPayment != null && pref.maxPayment != null) {
      return `${compactMoney(pref.minPayment)} – ${compactMoney(pref.maxPayment)} /mo`;
    }
    if (pref.maxPayment != null) return `Under ${compactMoney(pref.maxPayment)} /mo`;
    if (pref.minPayment != null) return `${compactMoney(pref.minPayment)}+ /mo`;
  }
  if (pref.kind === "mileage") {
    const { min, max } = odometerRange(pref);
    if (min != null && max != null) {
      return `${compactKm(min)} – ${compactKm(max)}`;
    }
    if (max != null) return `Under ${compactKm(max)}`;
    if (min != null) return `${compactKm(min)}+`;
  }
  if (pref.kind === "location") {
    const city = pref.city?.trim();
    if (city && pref.nearby) return `${city} & Nearby`;
    return city || pref.label;
  }
  return pref.customValue?.trim() || pref.label;
}

export function hasDiscoverableLocation(profile: Pick<BuyerProfile, "lat" | "lng" | "geohash">) {
  return profile.lat != null && profile.lng != null && !!profile.geohash;
}

export function isUnderConnectionCap(profile: Pick<BuyerProfile, "connectionLimit">, activeCount: number) {
  if (profile.connectionLimit == null || profile.connectionLimit < 0) return true;
  return activeCount < profile.connectionLimit;
}

export type SetupRequirement = {
  id: string;
  title: string;
  hint: string;
  href: "/profile-edit" | "/interest-edit";
};

/** Fields sellers need before this buyer should appear in nearby search. */
export function missingToBeFound(profile: BuyerProfile): SetupRequirement[] {
  const missing: SetupRequirement[] = [];
  if (!hasDiscoverableLocation(profile)) {
    missing.push({
      id: "location",
      title: "Add your location",
      hint: "Dealers search nearby buyers. Without a place, you won’t show up.",
      href: "/profile-edit",
    });
  }
  return missing;
}

export function isDiscoverable(profile: BuyerProfile, activeConnectionCount = 0) {
  if (profile.acceptingChats === false) return false;
  return missingToBeFound(profile).length === 0 && isUnderConnectionCap(profile, activeConnectionCount);
}

export function isProfileLive(profile: BuyerProfile, activeConnectionCount = 0) {
  return isDiscoverable(profile, activeConnectionCount);
}

export function interestTitle(interest: VehicleInterest) {
  const named = [interest.make, interest.model, interest.trim].filter(Boolean).join(" ").trim();
  return named || interest.bodyStyle || "Vehicle";
}

export function interestMeta(interest: VehicleInterest) {
  const years =
    interest.yearMin && interest.yearMax
      ? `${interest.yearMin}-${interest.yearMax}`
      : interest.yearMin
        ? `${interest.yearMin}+`
        : interest.yearMax
          ? `Up to ${interest.yearMax}`
          : null;
  const named = [interest.make, interest.model, interest.trim].filter(Boolean).join(" ").trim();
  const km = interest.maxKm != null ? `Under ${interest.maxKm.toLocaleString()} km` : null;
  const extras = [
    interest.fuel,
    interest.transmission,
    interest.drivetrain,
    interest.engine,
    interest.seats ? `${interest.seats} seats` : "",
  ].filter(Boolean);
  return [years, interest.condition, interest.vehicleStatus, named ? interest.bodyStyle : null, km, ...extras]
    .filter(Boolean)
    .join(" • ");
}

export type ProfileChip = { key: string; label?: string; value: string };

export function formatIncome(value: string) {
  const digits = value.replace(/[^0-9]/g, "");
  if (!digits) return "";
  return `$${Number(digits).toLocaleString("en-US")}`;
}

export function profileChips(profile: BuyerProfile): ProfileChip[] {
  const chips: ProfileChip[] = [];
  for (const pref of profile.preferences) {
    if (pref.kind === "location") continue;
    const value = formatPreference(pref);
    if (!value) continue;
    chips.push({ key: pref.id, label: preferenceMeta(pref.kind).title, value });
  }
  for (const tag of profile.filterTags) {
    if (tag.trim()) chips.push({ key: `tag-${tag}`, value: tag.trim() });
  }
  const income = formatIncome(profile.income);
  if (income) chips.push({ key: "income", label: "Income", value: income });
  if (profile.creditScore.trim()) chips.push({ key: "credit", label: "Credit Score", value: profile.creditScore.trim() });
  if (profile.payment.trim()) chips.push({ key: "payment", label: "Payment", value: profile.payment.trim() });
  return chips;
}

export const INTEREST_COLORS = [
  ["#0060F8", "#0047C2"],
  ["#F87000", "#C2410C"],
  ["#0A1B4A", "#06102A"],
  ["#3B82F6", "#1D4ED8"],
] as const;
