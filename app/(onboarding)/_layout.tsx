import { peekGuest, useAuth } from "@/lib/auth";
import { Redirect, Stack } from "expo-router";


export default function Layout() {
  const { user, guest, ready } = useAuth();

  if (!ready) {
    return null;
  }

  if (user || guest || peekGuest()) {
    return <Redirect href="/home" />;
  }

  return (
    <Stack>
      <Stack.Screen name="onboarding" options={{ headerShown: false }} />
    </Stack>
  );
}
