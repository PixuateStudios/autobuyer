import { BrandLogo, BRAND_LOGO_HEIGHT } from "@/components/ScreenHeader";
import { colors, fonts } from "@/constants/theme";
import { useAuth } from "@/lib/auth";
import { auth } from "@/lib/firebase";
import { reportError } from "@/lib/errors";
import { signInWithApple, signInWithGoogleIdToken, socialAuthMessage } from "@/lib/socialAuth";
import { Ionicons } from "@expo/vector-icons";
import Constants from "expo-constants";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import * as Google from "expo-auth-session/providers/google";
import * as WebBrowser from "expo-web-browser";
import { sendPasswordResetEmail } from "firebase/auth";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  type TextInputProps,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const HERO = require("@/assets/images/home-hero-cars.png");

WebBrowser.maybeCompleteAuthSession();

const extra = (Constants.expoConfig?.extra ?? {}) as {
  googleWebClientId?: string;
  googleIosClientId?: string;
  googleAndroidClientId?: string;
};
const googleWebClientId = extra.googleWebClientId || "";
const googleIosClientId = extra.googleIosClientId || googleWebClientId;
const googleAndroidClientId = extra.googleAndroidClientId || googleWebClientId;
const googleReady = Boolean(googleWebClientId || googleIosClientId || googleAndroidClientId);

function authMessage(error: unknown) {
  const code = typeof error === "object" && error && "code" in error ? String(error.code) : "";
  if (code.includes("invalid-email")) return "Enter a valid email.";
  if (code.includes("invalid-credential") || code.includes("wrong-password") || code.includes("user-not-found")) {
    return "Email or password is incorrect.";
  }
  if (code.includes("email-already-in-use")) return "That email already has an account.";
  if (code.includes("weak-password")) return "Password should be at least 6 characters.";
  if (code.includes("too-many-requests")) return "Too many attempts. Try again in a moment.";
  return "Could not sign in. Try again.";
}

function Field({
  label,
  value,
  onChangeText,
  secure,
  ...rest
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  secure?: boolean;
} & Omit<TextInputProps, "value" | "onChangeText" | "secureTextEntry">) {
  const [hidden, setHidden] = useState(true);
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.fieldBox}>
        <TextInput
          {...rest}
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={secure ? hidden : false}
          placeholderTextColor={colors.textMuted}
          style={styles.fieldInput}
        />
        {secure ? (
          <Pressable onPress={() => setHidden((next) => !next)} hitSlop={8}>
            <Ionicons name={hidden ? "eye-outline" : "eye-off-outline"} size={18} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export default function Login() {
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const heroWidth = screenWidth * 1.265;
  const heroHeight = heroWidth * (720 / 1280);
  const { login, register, guest, enterGuest } = useAuth();
  const params = useLocalSearchParams<{ mode?: string }>();
  const [mode, setMode] = useState<"login" | "register">(params.mode === "register" ? "register" : "login");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetNote, setResetNote] = useState("");
  const [, googleResponse, promptGoogle] = Google.useIdTokenAuthRequest({
    clientId: googleIosClientId || googleAndroidClientId || "missing.apps.googleusercontent.com",
    iosClientId: googleIosClientId || undefined,
    androidClientId: googleAndroidClientId || undefined,
    webClientId: googleWebClientId || undefined,
  });

  useEffect(() => {
    if (params.mode === "register" || params.mode === "login") {
      setMode(params.mode);
    }
  }, [params.mode]);

  useEffect(() => {
    if (googleResponse?.type !== "success") return;
    const idToken = googleResponse.params.id_token;
    if (!idToken) return;
    setError("");
    setBusy(true);
    signInWithGoogleIdToken(idToken)
      .catch((err: unknown) => {
        const message = socialAuthMessage(err);
        if (message) setError(message);
      })
      .finally(() => setBusy(false));
  }, [googleResponse]);

  const onSubmit = async () => {
    setError("");
    if (!email.trim() || !password) {
      setError("Email and password are required.");
      return;
    }
    if (mode === "register" && (!firstName.trim() || !lastName.trim())) {
      setError("Add your first and last name so dealers know who you are.");
      return;
    }

    setBusy(true);
    try {
      if (mode === "login") {
        await login(email, password);
      } else {
        await register(firstName, lastName, email, password);
      }
    } catch (err) {
      reportError(mode === "login" ? "Logging in" : "Creating account", err, { alert: false });
      setError(authMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const onForgot = async () => {
    if (busy) return;
    if (!email.includes("@")) {
      setError("Enter the email on the account.");
      return;
    }
    setError("");
    setResetNote("");
    setBusy(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setResetNote("Reset link sent. Check your email.");
    } catch (err) {
      const code = typeof err === "object" && err && "code" in err ? String(err.code) : "";
      reportError("Resetting password", err, { alert: false });
      setError(code.includes("invalid-email") ? "Enter a valid email." : "Could not send a reset link.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        style={styles.screen}
        showsVerticalScrollIndicator={false}
        bounces
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
      >
        <View style={styles.bannerBleed} />
        <View style={styles.column}>
        <View style={[styles.banner, { paddingTop: insets.top + 14 }]}>
          <BrandLogo height={BRAND_LOGO_HEIGHT + 4} tintColor="#FFFFFF" />
          <Text style={styles.bannerSub}>{mode === "login" ? "Welcome back" : "Create your account"}</Text>
          <View style={styles.heroClip}>
            <Image
              source={HERO}
              style={{
                position: "absolute",
                width: heroWidth,
                height: heroHeight,
                left: (screenWidth - heroWidth) / 2,
                top: "50%",
                marginTop: -heroHeight / 2,
              }}
              contentFit="contain"
              contentPosition="center"
            />
          </View>
        </View>
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          {mode === "register" ? (
            <View style={styles.nameRow}>
              <View style={styles.nameField}>
                <Field label="First name" value={firstName} onChangeText={setFirstName} autoCapitalize="words" autoComplete="given-name" />
              </View>
              <View style={styles.nameField}>
                <Field label="Last name" value={lastName} onChangeText={setLastName} autoCapitalize="words" autoComplete="family-name" />
              </View>
            </View>
          ) : null}
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            autoComplete="email"
          />
          {resetting ? null : (
            <Field
              label="Password"
              value={password}
              onChangeText={setPassword}
              secure
              autoComplete={mode === "login" ? "password" : "new-password"}
            />
          )}
          {mode === "login" && !resetting ? (
            <Pressable
              hitSlop={6}
              style={styles.forgot}
              onPress={() => {
                setResetting(true);
                setError("");
                setResetNote("");
              }}
            >
              <Text style={styles.forgotText}>Forgot password?</Text>
            </Pressable>
          ) : null}
          {resetNote ? <Text style={styles.note}>{resetNote}</Text> : null}
          {error ? <Text style={styles.error}>{error}</Text> : null}
          {resetting ? (
            <>
              <Pressable
                style={[styles.primary, !email.includes("@") && styles.primaryOff]}
                onPress={onForgot}
                disabled={busy || !email.includes("@")}
              >
                {busy ? (
                  <ActivityIndicator color={colors.onBrand} />
                ) : (
                  <Text style={[styles.primaryText, !email.includes("@") && styles.primaryTextOff]}>Send reset link</Text>
                )}
              </Pressable>
              <Pressable
                style={styles.secondary}
                onPress={() => {
                  setResetting(false);
                  setError("");
                  setResetNote("");
                }}
              >
                <Text style={styles.secondaryText}>Back to log in</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Pressable style={styles.primary} onPress={onSubmit} disabled={busy}>
                {busy ? (
                  <ActivityIndicator color={colors.onBrand} />
                ) : (
                  <Text style={styles.primaryText}>{mode === "login" ? "Log in" : "Create account"}</Text>
                )}
              </Pressable>
              <Pressable
                style={styles.secondary}
                onPress={() => {
                  setError("");
                  setResetNote("");
                  setMode(mode === "login" ? "register" : "login");
                }}
              >
                <Text style={styles.secondaryText}>{mode === "login" ? "Create an account" : "Log in"}</Text>
              </Pressable>
            </>
          )}
          {resetting ? null : (
          <>
          <View style={styles.orRow}>
            <View style={styles.orLine} />
            <Text style={styles.orText}>or</Text>
            <View style={styles.orLine} />
          </View>
          <Pressable
            style={styles.social}
            disabled={busy}
            onPress={() => {
              setError("");
              setBusy(true);
              signInWithApple()
                .catch((err: unknown) => {
                  const message = socialAuthMessage(err);
                  if (message) setError(message);
                })
                .finally(() => setBusy(false));
            }}
          >
            <Ionicons name="logo-apple" size={18} color="#fff" />
            <Text style={styles.socialText}>Continue with Apple</Text>
          </Pressable>
          <Pressable
            style={[styles.social, styles.google]}
            disabled={busy}
            onPress={() => {
              if (!googleReady) {
                Alert.alert("Google", "Google sign-in still needs a client ID in the app config.");
                return;
              }
              setError("");
              void promptGoogle();
            }}
          >
            <Ionicons name="logo-google" size={16} color="#111" />
            <Text style={styles.googleText}>Continue with Google</Text>
          </Pressable>
          <Pressable
            onPress={async () => {
              if (!guest) await enterGuest();
              router.replace("/home");
            }}
          >
            <Text style={styles.preview}>{guest ? "Back to preview" : "Continue in preview"}</Text>
          </Pressable>
          </>
          )}
        </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flexGrow: 1,
    backgroundColor: colors.background,
  },
  column: {
    flexGrow: 1,
  },
  bannerBleed: {
    height: 800,
    marginTop: -800,
    backgroundColor: "#08498B",
  },
  banner: {
    flexGrow: 1,
    flexShrink: 1,
    minHeight: 0,
    backgroundColor: "#08498B",
    paddingHorizontal: 24,
    paddingBottom: 28,
    overflow: "hidden",
  },
  bannerSub: {
    marginTop: 6,
    color: "rgba(255,255,255,0.86)",
    fontFamily: fonts.semibold,
    fontSize: 16,
  },
  heroClip: {
    flexGrow: 1,
    flexShrink: 1,
    minHeight: 0,
    marginTop: 8,
    marginHorizontal: -24,
    overflow: "hidden",
  },
  nameRow: {
    flexDirection: "row",
    gap: 10,
  },
  nameField: {
    flex: 1,
  },
  sheet: {
    flexShrink: 0,
    marginTop: -24,
    backgroundColor: colors.background,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 24,
    paddingTop: 16,
  },
  field: {
    marginBottom: 10,
  },
  fieldLabel: {
    marginBottom: 4,
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: colors.textSecondary,
  },
  fieldBox: {
    height: 46,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
  },
  fieldInput: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 16,
    color: colors.text,
  },
  error: {
    color: colors.red,
    fontFamily: fonts.regular,
    fontSize: 14,
    marginBottom: 8,
  },
  primary: {
    marginTop: 2,
    height: 48,
    borderRadius: 27,
    backgroundColor: colors.brand,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryText: {
    color: colors.onBrand,
    fontFamily: fonts.semibold,
    fontSize: 16,
  },
  primaryOff: {
    backgroundColor: colors.washStrong,
  },
  primaryTextOff: {
    color: colors.textMuted,
  },
  secondary: {
    marginTop: 8,
    height: 44,
    borderRadius: 24,
    backgroundColor: colors.wash,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryText: {
    color: colors.brandInk,
    fontFamily: fonts.semibold,
    fontSize: 16,
  },
  forgot: {
    alignSelf: "flex-end",
    marginTop: -4,
    marginBottom: 6,
  },
  forgotText: {
    color: colors.brand,
    fontFamily: fonts.semibold,
    fontSize: 13,
  },
  note: {
    color: colors.green,
    fontFamily: fonts.regular,
    fontSize: 14,
    marginTop: 4,
    marginBottom: 8,
  },
  preview: {
    marginTop: 10,
    textAlign: "center",
    color: colors.brand,
    fontFamily: fonts.semibold,
    fontSize: 15,
  },
  orRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 12,
    marginBottom: 10,
  },
  orLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
  },
  orText: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 13,
  },
  social: {
    height: 46,
    borderRadius: 25,
    backgroundColor: "#111",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginBottom: 10,
  },
  socialText: {
    color: "#fff",
    fontFamily: fonts.semibold,
    fontSize: 16,
  },
  google: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  googleText: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 16,
  },
});
