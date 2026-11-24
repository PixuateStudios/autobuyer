import { AppTabBar } from "@/components/AppTabBar";
import { peekBudgetSetup, peekGuest, useAuth } from "@/lib/auth";
import { Redirect, Tabs } from "expo-router";

export default function TabsLayout() {
  const { user, guest, ready, needsBudgetSetup } = useAuth();

  if (!ready) {
    return null;
  }

  if (user && (needsBudgetSetup || peekBudgetSetup())) {
    return <Redirect href="/setup-budget" />;
  }

  if (!user && !guest && !peekGuest()) {
    return <Redirect href="/onboarding" />;
  }

  return (
    <Tabs
      initialRouteName="home"
      tabBar={(props) => <AppTabBar {...props} />}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tabs.Screen name="home" options={{ title: "Home" }} />
      <Tabs.Screen name="messages" options={{ title: "Inbox" }} />
      <Tabs.Screen name="profile" options={{ title: "Profile" }} />
    </Tabs>
  );
}
