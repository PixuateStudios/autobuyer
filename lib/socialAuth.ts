import { markBudgetSetup } from "@/lib/auth";
import { auth } from "@/lib/firebase";
import * as Crypto from "expo-crypto";
import {
  getAdditionalUserInfo,
  GoogleAuthProvider,
  OAuthProvider,
  signInWithCredential,
  updateProfile,
} from "firebase/auth";
import { Platform } from "react-native";

function randomNonce(length = 32) {
  const charset = "0123456789ABCDEFGHIJKLMNOPQRSTUVXYZabcdefghijklmnopqrstuvwxyz-._";
  const bytes = Crypto.getRandomBytes(length);
  let result = "";
  for (let i = 0; i < length; i++) result += charset[bytes[i] % charset.length];
  return result;
}

async function finish(cred: Awaited<ReturnType<typeof signInWithCredential>>, nameHint?: string) {
  const name = (nameHint || cred.user.displayName || "").trim();
  if (name && name !== cred.user.displayName) {
    await updateProfile(cred.user, { displayName: name }).catch(() => undefined);
  }
  if (getAdditionalUserInfo(cred)?.isNewUser) {
    await markBudgetSetup();
  }
  return cred.user;
}

export async function signInWithApple() {
  if (Platform.OS !== "ios") {
    throw new Error("Sign in with Apple is available on iPhone.");
  }

  const AppleAuthentication = await import("expo-apple-authentication");
  const available = await AppleAuthentication.isAvailableAsync().catch(() => false);
  if (!available) {
    throw new Error("Sign in with Apple needs a new dev build that includes Apple sign-in.");
  }

  const rawNonce = randomNonce();
  const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
  const apple = await AppleAuthentication.signInAsync({
    requestedScopes: [
      AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
      AppleAuthentication.AppleAuthenticationScope.EMAIL,
    ],
    nonce: hashedNonce,
  });
  if (!apple.identityToken) throw new Error("Apple did not return a sign-in token.");

  const provider = new OAuthProvider("apple.com");
  const credential = provider.credential({
    idToken: apple.identityToken,
    rawNonce,
  });
  const cred = await signInWithCredential(auth, credential);
  const name = [apple.fullName?.givenName, apple.fullName?.familyName].filter(Boolean).join(" ");
  return finish(cred, name);
}

export async function signInWithGoogleIdToken(idToken: string) {
  const credential = GoogleAuthProvider.credential(idToken);
  const cred = await signInWithCredential(auth, credential);
  return finish(cred);
}

export function socialAuthMessage(error: unknown) {
  const code = typeof error === "object" && error && "code" in error ? String((error as { code: string }).code) : "";
  if (code.includes("ERR_REQUEST_CANCELED") || code.includes("ERR_CANCELED")) return "";
  if (code.includes("account-exists-with-different-credential")) {
    return "That email already uses a different sign-in method.";
  }
  if (error instanceof Error && error.message) return error.message;
  return "Could not sign in.";
}
