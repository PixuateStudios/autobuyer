import { interestTitle, type BuyerProfile } from "@/lib/buyer";
import { isPermissionError, reportError } from "@/lib/errors";
import { db } from "@/lib/firebase";
import * as Crypto from "expo-crypto";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";

export const MEET_ORIGIN = "https://dealership-15869.web.app";

const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

export type MeetCard = {
  code: string;
  buyerId: string;
  firstName: string;
  lookingFor: string;
  city: string;
  photoUrl: string;
};

export function meetUrl(card: Pick<MeetCard, "code" | "buyerId" | "firstName">) {
  const url = new URL(`${MEET_ORIGIN}/meet/${card.code}`);
  url.searchParams.set("b", card.buyerId);
  if (card.firstName.trim()) url.searchParams.set("n", card.firstName.trim());
  return url.toString();
}

function makeCode() {
  const bytes = Crypto.getRandomBytes(10);
  let code = "";
  for (let index = 0; index < bytes.length; index += 1) {
    code += ALPHABET[bytes[index] % ALPHABET.length];
  }
  return code;
}

function lookingFor(profile: BuyerProfile) {
  return profile.interests
    .slice(0, 3)
    .map((interest) => interestTitle(interest))
    .filter(Boolean)
    .join(", ");
}

export async function publishMeetCard(uid: string, profile: BuyerProfile): Promise<MeetCard> {
  let code = profile.meetCode && profile.meetCode.length >= 8 ? profile.meetCode : makeCode();
  try {
    const buyerSnap = await getDoc(doc(db, "buyers", uid));
    const stored = buyerSnap.data()?.meetCode;
    if (typeof stored === "string" && stored.length >= 8) code = stored;
  } catch (error) {
    reportError("Reading dealership code", error, { alert: false });
  }

  const card: MeetCard = {
    code,
    buyerId: uid,
    firstName: profile.firstName.trim() || profile.name.trim().split(/\s+/)[0] || "Buyer",
    lookingFor: lookingFor(profile),
    city: profile.locationCity.trim() || profile.location.split(",")[0]?.trim() || "",
    photoUrl: profile.photoUrl || "",
  };

  try {
    await setDoc(doc(db, "buyers", uid), { meetCode: code }, { merge: true });
  } catch (error) {
    reportError("Saving dealership code", error, { alert: false });
  }

  try {
    await setDoc(doc(db, "meetCards", code), { ...card, updatedAt: serverTimestamp() });
  } catch (error) {
    if (!isPermissionError(error)) reportError("Publishing dealership code", error, { alert: false });
  }

  return card;
}
