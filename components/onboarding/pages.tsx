import { globalStyles } from "@/app/_layout";
import { AnimatedEntryCard } from "@/components/onboarding/AnimatedEntryCard";
import { onboardingStyles } from "@/components/onboarding/styles";
import { colors } from "@/constants/theme";
import { useAuth } from "@/lib/auth";
import { ChatPreview, DealersPreview, ProfilePreview } from "@/components/onboarding/PreviewPhone";
import { useRouter } from "expo-router";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

function Legal() {
  return (
    <Text style={[globalStyles.h4, { fontSize: 15, textAlign: "center", marginTop: 15 }]}>
      By proceeding to use Carloop, you agree to our
      <Text style={{ color: colors.accent }}>{" terms of service "}</Text>
      and
      <Text style={{ color: colors.accent }}>{" privacy policy "}</Text>
    </Text>
  );
}

export function Page_2({ setCurrentPage }: { setCurrentPage: (page: number) => void }) {
  return (
    <>
      <View style={[onboardingStyles.previewWindow, { height: 320 }]}>
        <AnimatedEntryCard>
          <ProfilePreview />
        </AnimatedEntryCard>
      </View>

      <View style={styles.copy}>
        <Text style={[globalStyles.funnelExtraBold, { textAlign: "center", fontSize: 30 }]}>
          Create a profile. Let local dealers know what you&apos;re looking for
        </Text>
      </View>

      <View style={onboardingStyles.footer}>
        <TouchableOpacity style={onboardingStyles.nextButton} onPress={() => setCurrentPage(3)}>
          <Text style={[globalStyles.h3, { color: "white" }]}>Next</Text>
        </TouchableOpacity>
        <Legal />
      </View>
    </>
  );
}

export function Page_3({ setCurrentPage }: { setCurrentPage: (page: number) => void }) {
  return (
    <>
      <View style={[onboardingStyles.previewWindow, { height: 320 }]}>
        <AnimatedEntryCard>
          <DealersPreview />
        </AnimatedEntryCard>
      </View>

      <View style={styles.copy}>
        <Text style={[globalStyles.funnelExtraBold, { textAlign: "center", fontSize: 30 }]}>
          Watch as local dealers reach out to help you find it
        </Text>
      </View>

      <View style={onboardingStyles.footer}>
        <TouchableOpacity style={onboardingStyles.nextButton} onPress={() => setCurrentPage(4)}>
          <Text style={[globalStyles.h3, { color: "white" }]}>Next</Text>
        </TouchableOpacity>
        <Legal />
      </View>
    </>
  );
}

export function Page_4() {
  const router = useRouter();
  const { enterGuest } = useAuth();

  return (
    <>
      <View style={[onboardingStyles.previewWindow, { height: 320 }]}>
        <AnimatedEntryCard>
          <ChatPreview />
        </AnimatedEntryCard>
      </View>

      <View style={styles.copy}>
        <Text style={[globalStyles.funnelExtraBold, { textAlign: "center", fontSize: 30 }]}>
          Chat and call without sharing personal contact information
        </Text>
      </View>

      <View style={[onboardingStyles.footer, { height: 196 }]}>
        <TouchableOpacity
          style={onboardingStyles.nextButton}
          onPress={async () => {
            await enterGuest();
            router.replace("/home");
          }}
        >
          <Text style={[globalStyles.h3, { color: "white" }]}>Continue in preview</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => router.push({ pathname: "/login", params: { mode: "login" } })}
        >
          <Text style={[globalStyles.h4, { fontSize: 15, textAlign: "center", marginTop: 14 }]}>
            Already have an account?
            <Text style={{ color: colors.accent }}> Log in</Text>
          </Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => router.push({ pathname: "/login", params: { mode: "register" } })}>
          <Text style={[globalStyles.h4, { fontSize: 15, textAlign: "center", marginTop: 8 }]}>
            New here?
            <Text style={{ color: colors.accent }}> Create an account</Text>
          </Text>
        </TouchableOpacity>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  copy: {
    width: "100%",
    flex: 1,
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
  },
});
