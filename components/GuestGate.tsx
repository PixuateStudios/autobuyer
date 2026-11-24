import { useAuth } from "@/lib/auth";
import { openCreateAccount } from "@/lib/guest";
import { router } from "expo-router";
import { useEffect, type ReactNode } from "react";
import { Alert } from "react-native";

export function GuestGate({ children }: { children: ReactNode }) {
  const { guest } = useAuth();

  useEffect(() => {
    if (!guest) return;
    Alert.alert("Create an account", "Sign up to save a real buyer profile and talk with dealerships.", [
      {
        text: "Not now",
        style: "cancel",
        onPress: () => {
          if (router.canGoBack()) router.back();
          else router.replace("/home");
        },
      },
      { text: "Create account", onPress: openCreateAccount },
    ]);
  }, [guest]);

  if (guest) return null;
  return children;
}
